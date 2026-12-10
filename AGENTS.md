# TataNaskah --- Agent Instructions

These rules apply to every coding agent and every task in this repository.

## 1. Source of truth and precedence

Read the relevant documents before changing code:

1. `README.md`
2. `docs/PRD.md`
3. `docs/ARCHITECTURE.md`
4. Relevant track document: `docs/BACKEND.md` or `docs/FRONTEND.md`
5. `docs/ERD.md`, `docs/DESIGN.md`, `docs/PHASES.md`, and `docs/TESTING.md` as applicable.

The approved product and architecture decisions in these documents take precedence over generic suggestions. If documents conflict, stop, report the conflict, and propose a documented resolution. Do not silently invent a new product or architecture decision.

## 2. Track boundaries

### Backend agent owns (`backend/`)

- FastAPI application, routers, Pydantic request/response schemas, background task orchestration, and rate limiting.
- Document extraction (`python-docx`, `PyMuPDF`), `.docx` template style inspection, auto-inference style analyzer, `.docx` builder/reconstructor, and XML preservation.
- Gemini API client, chapter/paragraph chunking logic, structured JSON validation, and bilingual (Indonesian & English) typo/grammar correction prompts.
- Ephemeral `/tmp` file lifecycle and automatic TTL cleanup worker.
- PostgreSQL metadata migrations/queries (if enabled) and `pytest` test suite.

### Frontend agent owns (`frontend/`)

- Next.js (App Router) + TypeScript pages, components, hooks, and client-side state.
- Multi-source input uploader (`.docx`, `.pdf`, copy-paste text) and custom `.docx` template uploader.
- Mode selection UI (`format_only`, `typo_only`, `format_and_typo`) and language selector (`auto`, `id`, `en`, `mixed`).
- Client-side `.docx` preview renderer (`docx-preview`), interactive typo diff viewer, and download flow.
- Frontend unit/component tests (`Vitest`) and E2E tests (`Playwright`).

### Shared contracts

- REST API endpoints, request multipart/JSON payloads, job status states, typo diff JSON shape, error response format, and file limits are shared contracts documented in `docs/BACKEND.md`.
- Do not independently change a shared contract from one track. Update `docs/BACKEND.md` first and coordinate both tracks.
- Do not edit the other track's files unless the task explicitly authorizes cross-track work.

## 3. Architecture & Free-Tier guardrails

- **Zero Paid Infrastructure ($0/month):** Do not introduce paid queues (managed Redis), paid object storage (S3 buckets), or heavy server-side Office suites (LibreOffice) that exceed Free Tier RAM/disk limits.
- **Stateless Ephemeral Storage:** Never store user-uploaded drafts, custom templates, or generated output files permanently on disk or in PostgreSQL. All files must live under `/tmp/tatanaskah/{job_id}/` and be purged upon download or TTL expiry (15 minutes).
- **Author Fidelity (No Hallucinated Rewriting):** In `format_only` mode, zero words may be added, removed, or paraphrased. In `typo_only` and `format_and_typo` modes, only objective typos, spelling errors, capitalization, and punctuation errors in Indonesian (EYD V / KBBI) or English may be corrected—never rewrite style, arguments, citations, or technical terms.
- **Chunked AI Execution:** Never send an entire multi-chapter thesis in a single LLM request. Split documents into bounded chunks with rate-limit retry/backoff to respect Gemini Free Tier RPM/TPM quotas.
- **Client-Side Document Preview:** Render `.docx` previews in the browser via `docx-preview`; do not generate server-side preview images or PDFs.

## 4. Security and privacy

- Validate uploaded file magic bytes/MIME types (`application/vnd.openxmlformats-officedocument.wordprocessingml.document` and `application/pdf`), not file extensions alone.
- Enforce strict upload size limits (default: 15 MB for draft, 10 MB for custom template, 150,000 characters for pasted text) and page/paragraph caps to prevent memory exhaustion on free containers.
- Sanitize filenames and generate server-controlled UUIDs for `/tmp` directories to prevent path traversal.
- Never log user document text, custom template contents, or API keys in application logs.
- Never expose `GEMINI_API_KEY` or database secrets to the frontend bundle.

## 5. Engineering rules

- Keep modules cohesive, typed (Python type hints + Pydantic v2; strict TypeScript), and dependency-light.
- Add or update automated tests (`pytest` / `Vitest`) for every behavior change.
- Do not weaken validation, file checks, or rate limits to make tests pass.
- Update relevant documentation when contracts or behavior change.
- Do not commit, push, or deploy unless explicitly requested by the project owner.

## 6. Required implementation report

At the end of each task, report:
1. Scope completed and files changed.
2. API/schema contract changes (if any).
3. Tests and checks run, with results.
4. Security, free-tier quota, or compatibility caveats.
5. Remaining work and blockers.
6. Suggested commit message only; do not create a commit without approval.

## Required skills

Before implementation, inspect and read the relevant skill instructions from `~\.agents\skills\`:

### Shared
- `domain-modeling`: required when designing or updating `DocumentIR`, `StyleSpec`, and AI diff schemas.
- `codebase-design` & `improve-codebase-architecture`: use when structuring service boundaries across `extractor`, `template_inspector`, `ai_processor`, and `docx_builder`.
- `implement-spec`: use when executing phased deliverables from `docs/PHASES.md`.

### Backend (`backend/`)
- `supabase-postgres-best-practices`: required for PostgreSQL schema, indexing, and retention cleanup queries.
- `hunt-file-upload` & `hunt-xxe`: required when implementing or auditing `.docx` / `.pdf` upload validation and XML/ZIP parsing safety.
- `hunt-llm-ai` & `cost`: required when designing Gemini structured prompts, prompt-injection guards, and token chunking budgets.

### Frontend (`frontend/`)
- `modern-web-guidance`: required for `docx-preview` rendering, `Blob` lifecycle cleanup, file dropzones, and accessibility.
- `frontend-design` & `ui-ux-pro-max`: required for implementing the editorial workspace and split-screen diff UI in `docs/DESIGN.md`.
- `antislop-ui` & `antislop-layoutmobile`: required to verify mobile responsiveness and polished visual hierarchy.
- `setup-ts-deep-modules`: use when structuring TypeScript API clients and polling hooks.

### Quality & Verification
- `tdd`, `quality`, & `code-review`: required before marking any phase complete.