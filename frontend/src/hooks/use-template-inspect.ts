"use client";

import { useCallback, useState } from "react";

import { ApiError, inspectTemplate } from "@/lib/api-client";
import { validateTemplateFile } from "@/lib/validators";
import type { StyleSpec } from "@/types/api";

export function useTemplateInspect() {
  const [style, setStyle] = useState<StyleSpec | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inspect = useCallback(async (file: File) => {
    const validation = validateTemplateFile(file);
    if (!validation.valid) {
      setStyle(null);
      setError(validation.message ?? "Template tidak valid.");
      return null;
    }

    setLoading(true);
    setError(null);
    try {
      const inspectedStyle = await inspectTemplate(file);
      setStyle(inspectedStyle);
      return inspectedStyle;
    } catch (caught) {
      setStyle(null);
      setError(caught instanceof ApiError ? caught.message : "Template tidak dapat dibaca.");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setStyle(null);
    setError(null);
    setLoading(false);
  }, []);

  return { style, loading, error, inspect, reset };
}
