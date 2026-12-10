# Implementation Phases --- TataNaskah

## 1. Delivery rules

- Follow the shared API contracts in `docs/BACKEND.md` before connecting frontend and backend tracks.
- Keep all infrastructure choices strictly within **$0/month Free Tier** limits.
- Verify every phase against its exit criteria before moving to the next phase.
- Do not commit unless explicitly requested by the project owner.

## 2. Phase overview

| Phase | Scope | Estimate |
| :--- | :--- | :--- |
| 0 | Foundation, repo setup & sample fixtures | 1–2 days |
| 1 | Document extractor (`.docx`, `.pdf`, text) & Template Style Inspector | 3–4 days |
| 2 | Chunked Gemini AI engine (Structure Mapping + Bilingual ID/EN Typo Fixer) | 3–4 days |
| 3 | DOCX Reconstructor (`python-docx` styles, margins, section breaks, diffs) | 3–5 days |
| 4 | Next.js Frontend, `docx-preview` viewer & Diff Audit UI | 4–5 days |
| 5 | Free-Tier deployment (Cloudflare/Vercel + HF Spaces), hardening & QA | 2–3 days |

Indicative total: **16–23 days** for a single developer with AI coding assistance.

## 3. Phase 0 --- Foundation

### Scope

- Initialize `backend/` (Python 3.12+, FastAPI, `pyproject.toml`/`requirements.txt`, `pytest`) and `frontend/` (Next.js App Router, TypeScript, Tailwind CSS, `Vitest`).
- Configure CORS, environment variable templates (`.env.example`), and `GET /api/health`.
- Create 2–3 built-in preset `.docx` templates in `backend/templates/presets/` (e.g., `skripsi_id_standard.docx`, `jurnal_umum.docx`).
- Create test fixture drafts (messy Indonesian thesis `.docx`, English journal `.pdf`, mixed raw text).

### Exit criteria

- Both `backend` and `frontend` run locally and pass health check communication.
- Formatter, linter, and test runners execute cleanly.

## 4. Phase 1 --- Extraction & Template Style Inspector

### Scope

- Implement `DocumentExtractor` supporting `.docx` (paragraphs, inline runs, tables), `.pdf` (`PyMuPDF` block extraction & line-merge heuristics), and raw pasted text.
- Implement `TemplateInspector` to extract `StyleSpec` from user-uploaded `.docx` templates (`POST /api/templates/inspect`) and preset files.
- Implement `AutoInferAnalyzer` to compute dominant font, size, line spacing, and alignment when `template_source == "auto_infer"`.
- Implement `/tmp/tatanaskah/{job_id}/` workspace creation and 15-minute TTL cleanup worker.

### Exit criteria

- Uploaded custom `.docx` templates accurately report margins, fonts, spacing, and heading styles.
- Drafts without templates produce a valid normalized `StyleSpec` from their own dominant style.
- Scanned/empty PDFs and invalid file types return structured `400` errors.

## 5. Phase 2 --- AI Chunking & Bilingual Typo Engine

### Scope

- Implement chunk splitter (`~12–15 paragraphs` per chunk with 1-paragraph context overlap).
- Integrate `google-genai` (Gemini Free Tier) with strict Pydantic `response_schema`.
- Implement token-bucket rate limiter, `asyncio.Semaphore(2)`, and exponential backoff for `429` responses.
- Implement `format_only` verbatim guard and `typo_only` / `format_and_typo` bilingual (`id` & `en`) diff generator.

### Exit criteria

- Multi-chapter documents process without hitting rate-limit crashes.
- `format_only` mode preserves 100% of original words verbatim.
- Indonesian (KBBI/EYD V) and English typos are corrected accurately without rewriting author prose.

## 6. Phase 3 --- DOCX Reconstruction Engine

### Scope

- Implement `DocxBuilder` to apply `StyleSpec` onto a cloned target template `.docx` (or newly created `.docx` for `auto_infer`).
- Apply page size, margins, paragraph styles (`Heading 1..3`, `Normal`, `Quote`, `Bibliography`), line spacing, and first-line indentation.
- Implement thesis section-break page numbering (Roman `i, ii, iii` for front matter; Arabic `1, 2, 3` starting at `BAB I` / Chapter 1) when `document_type == "skripsi"`.
- Preserve inline bold/italic/superscript runs and basic Word tables.

### Exit criteria

- Generated `.docx` opens cleanly in Microsoft Word, LibreOffice, and `docx-preview` with zero XML corruption.
- Custom template headers/footers/margins are faithfully retained.

## 7. Phase 4 --- Frontend Workspace & Live Preview

### Scope

- Build 3-step workspace (`DraftInputPanel`, `TemplatePicker`, `ModeConfigBar`, `JobProgressView`).
- Integrate `docx-preview` in `DocxPreviewPane` with zoom controls and responsive scaling.
- Build `DiffAuditPanel` displaying typo corrections and applied formatting summary.
- Implement immediate session deletion (`DELETE /api/jobs/{job_id}`) and countdown banner.

### Exit criteria

- End-to-end user flow works smoothly on desktop and mobile viewports.
- Browser renders formatted `.docx` accurately without server-side PDF/image conversion.

## 8. Phase 5 --- Free-Tier Deployment & QA

### Scope

- Package `backend/Dockerfile` and deploy to **Hugging Face Spaces (Docker Free Tier)** or **Render**.
- Deploy `frontend/` to **Cloudflare Pages** or **Vercel (Free Tier)**.
- Configure IP rate limiting, cold-start UI feedback, and automated E2E QA suite.

### Exit criteria

- Live production URL runs at $0/month infrastructure cost.
- Ephemeral `/tmp` cleanup verified under repeated uploads.
- All automated backend, frontend, and E2E tests pass.
