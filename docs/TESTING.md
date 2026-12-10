# Testing Strategy --- TataNaskah

## 1. Testing principles

- Verify document fidelity first: formatting must never silently delete paragraphs, tables, or inline emphasis, and `format_only` must never alter user words.
- Test bilingual accuracy across both **Bahasa Indonesia** (EYD V / KBBI typos, `di-` prefix vs preposition, academic terms) and **English** (academic spelling, subject-verb typos, punctuation).
- Test custom `.docx` template extraction against diverse real-world templates (different margins, custom style names, Indonesian thesis templates, two-column/one-column journal templates).
- Verify ephemeral privacy cleanup (`/tmp` file deletion) and free-tier rate-limit backoff deterministically using mocks.

## 2. Backend tests (`pytest`)

Run from `backend/`:

```bash
pytest -v
```

### Required test suites

1. **`test_extractor.py` (Input Parsing):**
   - Extracts paragraphs, inline bold/italic runs, and tables from `.docx`.
   - Extracts multi-page text blocks and merges broken line wraps from text-based `.pdf`.
   - Rejects empty/scanned PDFs, corrupted zip archives, and oversized files (`> 15 MB`) with structured JSON errors.
   - Parses raw copy-paste text with chapter/heading detection.

2. **`test_template_inspector.py` (Custom Template & Auto-Infer):**
   - Extracts exact page size, margins (`top`, `bottom`, `left`, `right`), font family, font size, line spacing, and heading styles from custom `.docx` templates.
   - Computes dominant style accurately in `auto_infer` mode when a draft contains mixed fonts/sizes (e.g., 80% Times New Roman 12pt + 20% pasted Arial 10pt).

3. **`test_ai_processor.py` (Chunking & Bilingual Typo Engine):**
   - Splits long documents into bounded chunks without dropping boundary paragraphs.
   - Handles simulated Gemini `429 Too Many Requests` via exponential backoff without failing the job.
   - Enforces verbatim text preservation when `mode == "format_only"`.
   - Rejects over-eager AI responses that rewrite >15% of a paragraph's characters.
   - Produces structured `diff_items` for Indonesian and English typos.

4. **`test_docx_builder.py` (Output Generation):**
   - Produces valid `.docx` archives readable by `python-docx`.
   - Applies target template margins, fonts, line spacing, and heading styles.
   - Applies Roman (`i, ii, iii`) and Arabic (`1, 2, 3`) section page numbering for `skripsi` documents.
   - Preserves original layout untouched when `mode == "typo_only"`.

5. **`test_jobs_api.py` (API & Ephemeral Cleanup):**
   - Full lifecycle test: `POST /api/jobs` -> `GET /api/jobs/{id}` -> `GET /api/jobs/{id}/download` -> `DELETE /api/jobs/{id}`.
   - Verifies `/tmp/tatanaskah/{job_id}/` is completely removed upon delete and upon TTL expiration.

## 3. Frontend tests (`Vitest` & `Playwright`)

Run from `frontend/`:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

### Component & Hook Tests (`Vitest`)

- File dropzone rejects unsupported extensions (e.g., `.exe`, `.jpg`) and files exceeding size caps.
- `TemplatePicker` switches cleanly between `custom_upload`, `preset`, and `auto_infer` and displays `StyleBadgeCard`.
- `DiffAuditPanel` renders original vs. corrected snippets and filters by language.
- `use-format-job` handles polling states (`queued` -> `processing_ai` -> `completed` -> `failed`).

### End-to-End Scenarios (`Playwright`)

1. Upload `.docx` draft + custom `.docx` template -> select `format_and_typo` -> inspect preview and diff -> download `.docx`.
2. Paste raw Indonesian text without template (`auto_infer`) -> run `format_only` -> verify preview renders cleanly.
3. Upload `.pdf` English journal draft -> run `typo_only` -> verify English typo diffs appear.
4. Click "Hapus Sekarang" -> verify job session is purged (`404` on subsequent fetch).

## 4. Quality gates

A phase is not complete until:
- All `pytest` unit and API tests pass.
- `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build` pass.
- Sample generated `.docx` files pass structural XML validation.
- Documentation in `docs/` reflects any updated API fields or limits.
