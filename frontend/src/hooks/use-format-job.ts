"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, applyJobDecisions, createJob, deleteJob, downloadJob, getJob } from "@/lib/api-client";
import type { CreateJobInput, JobCreateResponse, JobDecisionAction, JobStatusResponse } from "@/types/api";

const POLL_INTERVAL_MS = 1200;
const TERMINAL_STATUSES = new Set(["completed", "failed", "expired"]);

export function useFormatJob() {
  const [job, setJob] = useState<JobStatusResponse | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loadingBlob, setLoadingBlob] = useState(false);
  const [applyingDecisions, setApplyingDecisions] = useState(false);
  const [estimatedSeconds, setEstimatedSeconds] = useState<number | null>(null);
  const [error, setError] = useState<ApiError | Error | null>(null);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blobRef = useRef<Blob | null>(null);
  const startedAtRef = useRef<number | null>(null);

  const clearPoll = useCallback(() => {
    if (pollRef.current) {
      clearTimeout(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    clearPoll();
    setJob(null);
    setJobId(null);
    setBlob(null);
    setSubmitting(false);
    setLoadingBlob(false);
    setApplyingDecisions(false);
    setEstimatedSeconds(null);
    setError(null);
    startedAtRef.current = null;
    blobRef.current = null;
  }, [clearPoll]);

  const poll = useCallback(async (id: string) => {
    try {
      const nextJob = await getJob(id);
      setJob(nextJob);
      if (startedAtRef.current && nextJob.progress_percent > 0 && nextJob.progress_percent < 100) {
        const elapsedSeconds = (Date.now() - startedAtRef.current) / 1000;
        setEstimatedSeconds(Math.max(1, Math.ceil((elapsedSeconds / nextJob.progress_percent) * (100 - nextJob.progress_percent))));
      } else if (TERMINAL_STATUSES.has(nextJob.status)) {
        setEstimatedSeconds(0);
      }
      if (TERMINAL_STATUSES.has(nextJob.status)) return;
      pollRef.current = setTimeout(() => { void poll(id); }, POLL_INTERVAL_MS);
    } catch (caught) {
      setError(caught instanceof Error ? caught : new Error("Status job tidak dapat dibaca."));
    }
  }, []);

  const submit = useCallback(async (input: CreateJobInput) => {
    clearPoll();
    setSubmitting(true);
    setError(null);
    setJob(null);
    setJobId(null);
    setBlob(null);
    setEstimatedSeconds(null);
    startedAtRef.current = Date.now();
    blobRef.current = null;
    try {
      const created: JobCreateResponse = await createJob(input);
      setJobId(created.job_id);
      void poll(created.job_id);
      return created;
    } catch (caught) {
      const nextError = caught instanceof Error ? caught : new Error("Job tidak dapat dibuat.");
      setError(nextError);
      return null;
    } finally {
      setSubmitting(false);
    }
  }, [clearPoll, poll]);

  const loadBlob = useCallback(async (force = false) => {
    if (!jobId) return null;
    if (!force && blobRef.current) return blobRef.current;
    setLoadingBlob(true);
    setError(null);
    try {
      const nextBlob = await downloadJob(jobId, { consume: false });
      blobRef.current = nextBlob;
      setBlob(nextBlob);
      return nextBlob;
    } catch (caught) {
      const nextError = caught instanceof Error ? caught : new Error("File hasil tidak dapat diunduh.");
      setError(nextError);
      return null;
    } finally {
      setLoadingBlob(false);
    }
  }, [jobId]);

  const updateDecision = useCallback(async (diffId: string, decision: JobDecisionAction) => {
    if (!jobId) return false;
    setApplyingDecisions(true);
    setError(null);
    try {
      const updated = await applyJobDecisions(jobId, { [diffId]: decision });
      setJob(updated);
      blobRef.current = null;
      await loadBlob(true);
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught : new Error("Keputusan revisi belum dapat diterapkan."));
      return false;
    } finally {
      setApplyingDecisions(false);
    }
  }, [jobId, loadBlob]);

  const removeSession = useCallback(async () => {
    if (!jobId) return true;
    try {
      await deleteJob(jobId);
      reset();
      return true;
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 404) {
        reset();
        return true;
      }
      setError(caught instanceof Error ? caught : new Error("Sesi tidak dapat dihapus."));
      return false;
    }
  }, [jobId, reset]);

  useEffect(() => {
    if (job?.status === "completed" && jobId && !blobRef.current) void loadBlob();
  }, [job?.status, jobId, loadBlob]);

  useEffect(() => () => clearPoll(), [clearPoll]);

  return {
    job,
    jobId,
    blob,
    submitting,
    loadingBlob,
    applyingDecisions,
    estimatedSeconds,
    error,
    submit,
    loadBlob,
    updateDecision,
    removeSession,
    reset,
  };
}
