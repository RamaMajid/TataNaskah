# Architecture --- TataNaskah

## 1. Architectural style

TataNaskah uses a **stateless modular monolith** split into two independently deployable applications:

- `frontend/`: Standalone **Next.js (App Router) + TypeScript + Tailwind CSS** application hosted on **Cloudflare Pages** or **Vercel (Free Tier)**.
- `backend/`: Python **FastAPI** application hosted on **Hugging Face Spaces (Docker Free Tier, 16 GB RAM)** or **Render (Free Tier)**.

They communicate over a documented REST HTTP API. Heavy rendering (`docx-preview`) is offloaded to the client browser, and file storage is strictly ephemeral (`/tmp`) to maintain a **$0/month operating budget** and strict document privacy.

## 2. High-level component diagram

```text
User Browser (Next.js + TypeScript)
  ├── Input Form (.docx / .pdf / Paste Text)
  ├── Optional Custom Template (.docx) or Preset Selector
  ├── Mode Selector (Format / Typo / Both) & Language (ID / EN / Auto)
  ├── Client-Side DOCX Renderer (docx-preview)
  └── Interactive Typo & Formatting Diff Viewer
           |
           | HTTP Multipart / JSON + Job Polling
           v
FastAPI Application (Python 3.12+)
  ├── API Router & File Validator (magic bytes, size, rate-limit)
  ├── Document Extractor (python-docx / PyMuPDF / plain-text parser)
  ├── Template Style Inspector & Auto-Infer Engine
  ├── Chunked AI Orchestrator (sliding window + RPM/TPM rate-limiter)
  ├── DOCX Reconstructor (python-docx + docxtpl + XML preservation)
  └── Ephemeral /tmp Lifecycle & TTL Shredder
           |                                |
           v                                v
Google AI Studio                    Supabase PostgreSQL (Optional)
(Gemini Free Tier API)              (Preset templates & job status metadata)
```

## 3. Responsibility boundaries

### Frontend (`frontend/`)

- Client-side file type/size pre-validation and text input handling.
- Submitting processing jobs and polling job progress (`/api/jobs/{job_id}`).
- Rendering the resulting `.docx` binary directly in the browser via `docx-preview`.
- Displaying side-by-side / inline typo diffs and formatting rule summaries.
- Triggering `.docx` file download.

### Backend (`backend/`)

- Strict validation of uploaded files (MIME/magic bytes, zip-bomb/size checks, page/character caps).
- Parsing source drafts into a normalized internal representation (`DocumentIR`: ordered list of blocks with metadata, inline runs, and tables).
- Extracting style rules (`StyleSpec`) from either an uploaded custom `.docx` template, a built-in preset, or statistical self-inference (`auto_infer`).
- Splitting `DocumentIR` into token-bounded chunks and calling Gemini API with Structured JSON Outputs.
- Rebuilding the final `.docx` file while preserving non-text structures (tables, equations, embedded images where supported).
- Managing `/tmp/tatanaskah/{job_id}/` lifecycle and purging expired artifacts.

### Google AI Studio (Gemini Free Tier)

- Semantic block classification (identifying chapters, headings, abstracts, body paragraphs, lists, captions, and bibliography entries).
- Bilingual typo, spelling, and punctuation correction (`id` and `en`) under strict non-rewriting constraints.

### Supabase PostgreSQL (Free Tier — Optional/Lightweight)

- Stores built-in preset template definitions and lightweight anonymous job tracking rows (`job_id`, `status`, `progress`, `expires_at`).
- **Never** stores user prose, uploaded files, or diff text. If Supabase is unconfigured in local dev, the backend falls back cleanly to an in-memory job store.

## 4. Document processing pipeline

1. **Ingestion & Validation:**
   - Backend creates an isolated workspace `/tmp/tatanaskah/{job_id}/` and returns `202` after buffering and validating input.
   - Background job extracts the draft and inspects the optional custom template while reporting `extracting` and `inspecting_template` statuses.
2. **Draft Extraction -> `DocumentIR`:**
   - **`.docx`:** Reads paragraphs, run formatting (`bold`, `italic`, `underline`, `superscript`, `subscript`), existing styles, and tables via `python-docx`.
   - **`.pdf`:** Extracts text blocks with bounding boxes and font sizes via `PyMuPDF` (`fitz`), merging broken line wraps into coherent paragraphs and inferring headings from font-size jumps.
   - **Raw Text:** Splits on blank lines and detects common markers (`BAB I`, `1.1`, `ABSTRACT`, `DAFTAR PUSTAKA`, etc.).
3. **Style Resolution -> `StyleSpec`:**
   - **`custom_upload`:** Parses the user's `.docx` template to extract page size, margins, `Normal` font/size/line-spacing/first-line-indent, `Heading 1..3` styles, and header/footer page-numbering setup.
   - **`preset`:** Loads a pre-inspected `.docx` base file from `backend/templates/presets/`.
   - **`auto_infer`:** Computes mode/median font family, font size, line spacing, and alignment across the uploaded `.docx` body paragraphs (or uses clean editorial defaults for `.pdf`/text) so inconsistent sections harmonize with the document's own dominant style.
4. **Chunked AI Analysis (Rate-Limit Safe):**
   - Groups `DocumentIR` blocks into chunks of ~20 paragraphs with 1-paragraph read-only context overlap.
   - A process-wide `asyncio.Semaphore(2)` and token-bucket rate limiter pace requests to stay safely under Gemini Free Tier RPM/TPM limits, with exponential backoff on HTTP `429`.
   - In `format_only` mode, deterministic role detection handles headings and body blocks without an AI request, guaranteeing 100% verbatim text preservation.
   - In `typo_only` and `format_and_typo` modes, the AI returns `semantic_role` plus `corrected_text` and a structured `changes[]` array for blocks containing actual typos/punctuation errors.
5. **DOCX Reconstruction:**
   - Clones the target template `.docx` (for `custom_upload` or `preset`) or creates a styled `.docx` from `StyleSpec` (for `auto_infer` or `typo_only`).
   - Applies mapped paragraph styles (`Heading 1`, `Heading 2`, `Normal`, `Bibliography`, etc.), margins, line spacing, and section page numbering (Roman numerals for front matter, Arabic numerals starting at 1 from `BAB I` / Chapter 1 when thesis structure is detected).
   - Writes `output.docx` to `/tmp/tatanaskah/{job_id}/output.docx`.
6. **Delivery & Shredding:**
   - Frontend fetches job result metadata + typo diff JSON, downloads `output.docx` as a blob, and renders it in-browser via `docx-preview`.
   - Background TTL sweeper deletes `/tmp/tatanaskah/{job_id}/` after 15 minutes (or immediately if user clicks "Hapus Sesi Sekarang").

## 5. Free-tier resilience & degraded behavior

- **Cold Start Handling:** Free containers on Hugging Face Spaces / Render may sleep after inactivity. Frontend checks `GET /api/health` on page load and displays a friendly *"Menyiapkan server pemroses..."* banner if waking up.
- **Partial AI Quota / Fallback:** If Gemini Free Tier daily quota is exhausted (`429` after retries), the backend can still complete deterministic rule-based structural formatting (`BAB`, `Sub-bab`, margins, fonts, spacing) and notify the user that AI typo checking is temporarily paused.
- **No-DB Fallback:** Backend runs smoothly with zero external database dependency during local development using an in-memory TTL dictionary for job state.

## 6. Security architecture

- UUIDv4 `job_id` acts as an unguessable capability token for polling and downloading a single ephemeral job.
- Strict magic-byte validation (`PK\x03\x04` + valid `[Content_Types].xml` for `.docx`; `%PDF-` header for `.pdf`).
- XML entity expansion protection (`defusedxml` / safe `lxml` parsing) when inspecting uploaded `.docx` archives.
- IP-based rate limiting on `POST /api/jobs` (e.g., 10 jobs/hour per IP) to protect shared free-tier API quotas.
- Automated background task every 60 seconds purging any `/tmp/tatanaskah/*` directory older than 15 minutes.
