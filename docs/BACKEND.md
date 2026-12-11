# Backend Track --- TataNaskah

## 1. Ownership

Backend owns the Python FastAPI service in `backend/`:
- Input validation, file extraction (`.docx`, `.pdf`, raw text), and `.docx` template style inspection.
- Auto-inference style analyzer (`auto_infer`) for template-free formatting.
- Chunked Gemini API integration, rate-limit pacing, and bilingual (`id` / `en`) typo diff generation.
- `.docx` reconstruction engine (`python-docx` + `lxml`) preserving inline emphasis and tables.
- Ephemeral `/tmp` workspace management and TTL cleanup worker.
- Automated `pytest` suite.

## 2. Technology direction

- **Python 3.12+** with **FastAPI** and **Uvicorn**.
- **Pydantic v2** for strict request/response schemas and Gemini structured output validation.
- **`python-docx` + `lxml`** for `.docx` reading, style inspection, and generation.
- **`PyMuPDF` (`fitz`)** for fast, lightweight text-block extraction from `.pdf` drafts.
- **`google-genai` SDK** (Gemini Free Tier: `gemini-2.5-flash` / `gemini-2.0-flash`).
- **`pytest` + `httpx`** for unit and API integration tests.

## 3. Suggested directory structure

```text
backend/
├── app/
│   ├── main.py                  # FastAPI app, CORS, lifespan & cleanup scheduler
│   ├── config.py                # Env settings (limits, TTL, Gemini key, CORS)
│   ├── api/
│   │   ├── routes_health.py     # GET /api/health
│   │   ├── routes_templates.py  # GET /api/templates/presets, POST /api/templates/inspect
│   │   └── routes_jobs.py       # POST /api/jobs, GET /api/jobs/{id}, download, delete
│   ├── schemas/
│   │   ├── ir.py                # DocumentIR, Block, InlineRun, TableBlock
│   │   ├── style.py             # StyleSpec, MarginSpec, FontSpec, HeadingSpec
│   │   └── job.py               # JobCreateOptions, JobStatusResponse, DiffItem
│   ├── services/
│   │   ├── extractor.py         # DOCX, PDF, and raw-text extractors -> DocumentIR
│   │   ├── template_inspector.py# Extracts StyleSpec from custom .docx or infers from draft
│   │   ├── ai_processor.py      # Chunking, rate-limiter, Gemini structured JSON calls
│   │   ├── docx_builder.py      # Applies StyleSpec & corrected blocks -> output.docx
│   │   └── cleanup.py           # Ephemeral /tmp/tatanaskah/{job_id} creation & TTL purge
│   └── templates/
│       └── presets/             # Built-in .docx templates (Skripsi ID, Jurnal, Umum)
├── tests/
│   ├── fixtures/                # Sample messy .docx, .pdf, custom templates (ID & EN)
│   ├── test_extractor.py
│   ├── test_template_inspector.py
│   ├── test_ai_processor.py
│   ├── test_docx_builder.py
│   └── test_jobs_api.py
├── Dockerfile                   # Ready for Hugging Face Spaces / Render Free Tier
└── requirements.txt
```

## 4. REST API contract

### Health & Presets

- `GET /api/health`
  - Returns `{ "status": "ok", "version": "0.1.0", "ai_available": true }`.
- `GET /api/templates/presets`
  - Returns built-in template metadata:
    `[{ "id": "skripsi_id_standard", "name": "Skripsi Standar Indonesia (4-4-3-3, TNR 12pt)", "category": "skripsi", "language": "id", "summary": { ... } }, ...]`

### Template Inspection (Pre-flight)

- `POST /api/templates/inspect` (`multipart/form-data`: `template_file`)
  - Validates uploaded `.docx` template and immediately returns extracted `StyleSpec` summary so the frontend can display detected margins, fonts, spacing, and heading styles before job submission.

### Document Processing Jobs

- `POST /api/jobs` (`multipart/form-data`)
  - Fields:
    - `draft_file`: optional file (`.docx` or `.pdf`, max 15 MB)
    - `raw_text`: optional string (max 150,000 chars; required if `draft_file` is omitted)
    - `mode`: `"format_only" | "typo_only" | "format_and_typo"`
    - `template_source`: `"custom_upload" | "preset" | "auto_infer"`
    - `template_file`: optional `.docx` file (required when `template_source == "custom_upload"`, max 10 MB)
    - `preset_id`: optional string (required when `template_source == "preset"`)
    - `language`: `"auto" | "id" | "en" | "mixed"` (default `"auto"`)
    - `document_type`: `"skripsi" | "jurnal" | "umum"` (default `"umum"`)
  - Returns `202 Accepted` immediately after input validation and upload buffering:
    `{ "job_id": "<uuid>", "status": "queued", "total_chunks": 0, "expires_at": "..." }`
  - Background status sequence: `queued` -> `extracting` -> `inspecting_template` -> `processing_ai` -> `building_docx` -> `completed` (or `failed`). `total_chunks` becomes available after extraction.

- `GET /api/jobs/{job_id}`
  - Returns job progress, detected `StyleSpec`, formatting summary, and `diff_items`:
    ```json
    {
      "job_id": "...",
      "status": "completed",
      "progress_percent": 100,
      "current_step": "Selesai",
      "style_applied": {
        "source": "custom_upload",
        "font_family": "Times New Roman",
        "font_size_pt": 12,
        "line_spacing": 1.5,
        "margins_cm": { "top": 4.0, "left": 4.0, "bottom": 3.0, "right": 3.0 }
      },
      "formatting_summary": [
        "Menyeragamkan 42 paragraf isi ke Times New Roman 12pt, spasi 1.5",
        "Memformat 5 judul bab utama (Heading 1) dan 12 sub-bab (Heading 2)"
      ],
      "diff_items": [
        {
          "diff_id": "d-001",
          "block_id": "b-14",
          "language": "id",
          "original": "Penelitian ini mengunakan metode kuantitatif di lapangan.",
          "corrected": "Penelitian ini menggunakan metode kuantitatif di lapangan.",
          "reason": "Typo ejaan baku KBBI: 'mengunakan' -> 'menggunakan'"
        }
      ],
      "download_ready": true,
      "expires_at": "2026-12-10T14:36:00Z"
    }
    ```

- `GET /api/jobs/{job_id}/download`
  - Streams `application/vnd.openxmlformats-officedocument.wordprocessingml.document` (`TataNaskah_<original_name>.docx`).
- `DELETE /api/jobs/{job_id}`
  - Immediately deletes `/tmp/tatanaskah/{job_id}/` on user request.

### Error contract

All `4xx`/`5xx` errors return:

```json
{
  "error": {
    "code": "INVALID_FILE_TYPE",
    "message": "Format file tidak didukung. Unggah file .docx atau .pdf berbasis teks.",
    "fields": { "draft_file": "Hanya menerima .docx atau .pdf" },
    "request_id": "req_..."
  }
}
```

## 5. Gemini Structured Output Schema & Guardrails

Each AI chunk call enforces a strict Pydantic `response_schema`:

```python
class BlockDecision(BaseModel):
    block_id: str
    semantic_role: Literal[
        "title", "author_meta", "abstract_id", "abstract_en", "keywords",
        "chapter_heading", "sub_heading_1", "sub_heading_2",
        "body_paragraph", "list_item", "quote",
        "table_caption", "figure_caption", "bibliography_entry"
    ]
    has_typo: bool
    corrected_text: str | None = None
    correction_notes: list[str] = []
```

Prompt & runtime invariants:
- When `mode == "format_only"`, `corrected_text` is ignored completely and original `DocumentIR` text is injected verbatim.
- System prompt explicitly forbids paraphrasing, synonym replacement, sentence restructuring, or altering citations/proper nouns/code/formulas.
- A post-AI similarity guard (Levenshtein / token-diff ratio check) flags/rejects any chunk where AI alters >15% of characters in a paragraph (preventing accidental rewriting).

## 6. Backend quality gates

- `pytest` unit tests for `.docx` extraction, `.pdf` extraction, custom template `StyleSpec` inspection, `auto_infer` dominant style detection, and `.docx` builder output verification.
- Mocked Gemini API tests verifying chunk splitting, `429` exponential backoff, `format_only` verbatim text guarantee, and `diff_items` generation for Indonesian & English typos.
- Verification that `/tmp/tatanaskah/{job_id}` is removed after TTL expiry.
