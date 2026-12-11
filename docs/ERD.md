# Entity Relationship & Ephemeral Storage Design --- TataNaskah

## 1. Core design principle: Zero Document Persistence

TataNaskah is intentionally architected as a **privacy-first, stateless processor**:
- **User document text, uploaded drafts, custom `.docx` templates, and diff snippets are NEVER stored in PostgreSQL.**
- All document binaries and intermediate JSON artifacts live strictly in ephemeral container storage (`/tmp/tatanaskah/{job_id}/`) and are shredded immediately upon user download/delete or within a **15-minute TTL**.
- PostgreSQL (Supabase Free Tier, 500 MB limit) is used **only** for lightweight preset template metadata, anonymous job status tracking, and rate-limit counters. If no database is configured, the backend operates seamlessly using an in-memory TTL store.

## 2. Database entities (Metadata Only)

### `preset_templates`

Stores curated built-in templates available to all users.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(64)` | `PRIMARY KEY` | Slug identifier (e.g., `skripsi_id_standard`, `jurnal_umum_1col`) |
| `name` | `VARCHAR(160)` | `NOT NULL` | Display title in UI |
| `category` | `VARCHAR(32)` | `NOT NULL CHECK (category IN ('skripsi', 'jurnal', 'umum'))` | Document category |
| `language` | `VARCHAR(16)` | `NOT NULL CHECK (language IN ('id', 'en', 'universal'))` | Target language convention |
| `file_path` | `VARCHAR(255)` | `NOT NULL` | Relative path inside `backend/templates/presets/` |
| `style_summary` | `JSONB` | `NOT NULL` | Pre-extracted `StyleSpec` summary for fast UI display |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Toggle visibility |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Creation timestamp |

### `processing_jobs`

Lightweight operational tracking for active ephemeral jobs (auto-pruned after 24 hours).

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Unguessable job capability token |
| `status` | `VARCHAR(32)` | `NOT NULL CHECK (status IN ('queued', 'extracting', 'inspecting_template', 'processing_ai', 'building_docx', 'completed', 'failed', 'expired'))` | Current pipeline stage |
| `mode` | `VARCHAR(24)` | `NOT NULL CHECK (mode IN ('format_only', 'typo_only', 'format_and_typo'))` | Selected processing mode |
| `template_source` | `VARCHAR(24)` | `NOT NULL CHECK (template_source IN ('custom_upload', 'preset', 'auto_infer'))` | Template source mode |
| `language` | `VARCHAR(16)` | `NOT NULL` | `auto`, `id`, `en`, or `mixed` |
| `total_chunks` | `INTEGER` | `NOT NULL DEFAULT 0` | Total AI chunks scheduled |
| `completed_chunks` | `INTEGER` | `NOT NULL DEFAULT 0` | Completed AI chunks |
| `typo_count` | `INTEGER` | `NOT NULL DEFAULT 0` | Aggregate count of typos fixed (no text stored) |
| `error_code` | `VARCHAR(64)` | `NULL` | Machine-readable error code if failed |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Ephemeral `/tmp` file deletion deadline (`created_at + 15 minutes`) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Job creation timestamp |
| `completed_at` | `TIMESTAMPTZ` | `NULL` | Completion timestamp |

## 3. Ephemeral filesystem layout (`/tmp`)

```text
/tmp/tatanaskah/
└── {job_id}/                     # Created per job, mode 0700
    ├── draft_input.{docx|pdf}    # Deleted immediately after DocumentIR extraction
    ├── custom_template.docx      # Deleted immediately after StyleSpec extraction
    ├── result_meta.json          # Formatting summary + diff_items (deleted at TTL)
    └── output.docx               # Formatted output file (deleted on delete or TTL)
```

## 4. Retention & cleanup rules

- Raw input files (`draft_input.*`, `custom_template.docx`) are unlinked immediately once `DocumentIR` and `StyleSpec` are parsed in memory—even before AI processing finishes.
- `output.docx` and `result_meta.json` are deleted when:
  1. The user triggers `DELETE /api/jobs/{job_id}` ("Hapus Sesi Sekarang"), OR
  2. The background sweeper runs (every 60 seconds) and finds `now() >= expires_at` (15 minutes after job creation).
- Database rows in `processing_jobs` contain zero user content and are pruned daily when `created_at < now() - interval '24 hours'`.
