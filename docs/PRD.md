# Product Requirements Document --- TataNaskah

## 1. Product summary

TataNaskah is a browser-based document formatting and proofreading assistant designed for students, researchers, and everyday writers. Users upload a raw draft (`.docx`, `.pdf`, or pasted plain text) and optionally upload their own target `.docx` template (or choose a built-in preset). If no template is provided, TataNaskah inspects the uploaded draft itself and normalizes formatting inconsistencies based on the document's own dominant style. Users can independently toggle **Template/Layout Formatting**, **Typo & Spelling Correction** (covering Bahasa Indonesia and English), or **Both**, inspect changes via a live browser preview and typo diff log, and download a clean `.docx` file.

## 2. Product goals

- Eliminate tedious manual reformatting of university theses (**Skripsi/Tesis**), academic journals (**Jurnal Ilmiah**), and general reports (**Penulisan Umum**).
- Allow users to bring their own institutional `.docx` template without requiring manual template tagging.
- Provide intelligent fallback formatting (**Self-Consistent Auto-Format**) when a user has no template file.
- Catch and fix objective typos, spelling mistakes, and punctuation errors in **Bahasa Indonesia** and **English** without altering the author's original voice, citations, or technical terminology.
- Operate reliably on a **$0/month free-tier infrastructure** with immediate auto-deletion of user files for privacy.

## 3. Non-goals for MVP

- Full generative AI essay writing, paraphrasing, or content expansion.
- Collaborative real-time multi-user Google Docs-style editing.
- OCR for scanned/handwritten image-only PDFs (text-based PDFs only in MVP).
- Automated LaTeX compilation or complex multi-column journal figure reflowing beyond standard Word table/paragraph layout.
- Permanent cloud document library or paid subscription billing.

## 4. Users and use cases

### 4.1 Mahasiswa (Skripsi / Tesis / Laporan Praktikum)

- Has a messy thesis draft compiled from multiple files with inconsistent fonts, spacing, margins, and chapter headings.
- Uploads their campus's official `.docx` template (`Pedoman_Skripsi.docx`) along with their draft, selects **Format Template + Perbaiki Typo (Bahasa Indonesia)**, reviews corrected typos, and downloads a ready-to-print `.docx`.

### 4.2 Penulis Jurnal Ilmiah (Dosen / Peneliti)

- Prepares a manuscript in English or Indonesian for a specific conference or journal.
- Uploads the journal's `.docx` author template or selects a preset, runs **Format + Typo Correction**, and verifies that abstracts, headings, and body paragraphs conform to the template.

### 4.3 Penulis Umum (Artikel / Makalah / Dokumen Kerja)

- Pastes rough text or uploads a `.docx`/`.pdf` draft without any template file.
- Uses **Auto-Format Tanpa Template** + **Perbaiki Typo** to produce a visually uniform, typo-free `.docx` document.

## 5. Core product decisions

| Area | Decision |
| :--- | :--- |
| **Target Document Types** | Skripsi/Tesis, Jurnal Ilmiah, Penulisan Umum |
| **Processing Modes** | `format_only`, `typo_only`, `format_and_typo` |
| **Supported Languages** | Bahasa Indonesia (`id`), English (`en`), Bilingual/Mixed (`mixed`), Auto-detect (`auto`) |
| **Template Modes** | `custom_upload` (user `.docx`), `preset` (built-in templates), `auto_infer` (no template; normalize from draft) |
| **Draft Input Formats** | `.docx` file, `.pdf` file (text-based), Copy-paste plain text |
| **Output Format** | Formatted `.docx` + JSON Typo & Formatting Diff Report |
| **Document Preview** | Client-side browser rendering (`docx-preview`) |
| **Retention & Privacy** | Ephemeral `/tmp` processing; deleted after download or 15-minute TTL |
| **Infrastructure Budget** | $0/month (Free Tier cloud services) |

## 6. User journeys

### 6.1 Formatting with a Custom User Template

1. User opens TataNaskah (no mandatory account registration required).
2. User uploads their raw draft (`.docx` or `.pdf`) or pastes raw text.
3. User selects **"Unggah Template Sendiri (.docx)"** and uploads their target template file.
4. Backend inspects the template's margins, page size, fonts, line spacing, and heading styles, returning a quick summary badge (e.g., *Times New Roman 12pt, Spasi 1.5, Margin 4-4-3-3 cm*).
5. User chooses processing mode (`format_only`, `typo_only`, or `format_and_typo`) and language (`auto`, `id`, `en`, `mixed`).
6. System processes the document in chunks, updates progress, and displays the result in a split-screen view: **Live `.docx` Preview** + **Typo & Formatting Changelog**.
7. User downloads the `.docx` file; server purges temporary job files.

### 6.2 Formatting Without a Template (`auto_infer`)

1. User uploads a draft (`.docx`, `.pdf`, or pasted text) and selects **"Tanpa Template (Sesuaikan Otomatis dari File)"**.
2. If input is `.docx`, the system analyzes the document's existing style distribution (e.g., 85% of body paragraphs use Calibri 11pt 1.15 spacing, while 15% were pasted from the web in Arial 10pt) and normalizes outliers to match the dominant style.
3. If input is `.pdf` or plain text, the system applies clean, balanced default typography (e.g., Times New Roman or Calibri 12pt, 1.15–1.5 line spacing, clear heading hierarchy).
4. Optional typo correction runs on the text blocks, and the user downloads the polished `.docx`.

### 6.3 Typo-Only Proofreading

1. User uploads a `.docx` that already has the right layout, selecting **"Perbaiki Typo Saja (`typo_only`)"**.
2. System preserves all existing `.docx` styles, headers, footers, margins, and tables untouched, replacing only verified typos/spelling/punctuation errors in-place and generating a side-by-side diff list.

## 7. Functional requirements

### Input & Validation

- Accept `.docx` up to 15 MB, text-based `.pdf` up to 15 MB, and pasted text up to 150,000 characters (~25,000 words).
- Accept custom template `.docx` up to 10 MB.
- Detect scanned/empty PDFs and return a clear, actionable message asking for a text-based PDF or `.docx`.

### Template Inspector & Auto-Inference

- Extract page dimensions (A4/Letter), margins, default `Normal` font/size/line-spacing/alignment, and `Heading 1`–`Heading 3` styles from uploaded `.docx` templates.
- Support Roman numeral front-matter (`i, ii, iii`) vs. Arabic numeral main-chapter (`1, 2, 3`) section breaks for Indonesian thesis presets and templates containing section markers.
- When no template is provided (`auto_infer`), compute dominant style statistics from the input `.docx` (or fall back to clean standard defaults for `.pdf`/raw text).

### AI Structure Mapping & Bilingual Typo Engine

- Classify document blocks into semantic roles (`title`, `author_meta`, `abstract_id`, `abstract_en`, `keywords`, `chapter_heading`, `sub_heading_1`, `sub_heading_2`, `body_paragraph`, `list_item`, `quote`, `table_caption`, `figure_caption`, `bibliography_entry`) without modifying prose wording in `format_only` mode.
- Detect and fix typos, spelling errors (KBBI / EYD V for Indonesian; standard academic spelling for English), double spaces, and misplaced punctuation in `typo_only` and `format_and_typo` modes.
- Produce a structured `diff_items` array (`chunk_index`, `block_id`, `original_snippet`, `corrected_snippet`, `reason`, `language`) so users can verify every single change.

### Preview, Diff & Export

- Render the output `.docx` directly in the browser via `docx-preview`.
- Provide filterable/searchable diff panel for typo fixes and a summary of applied formatting rules.
- Export final `.docx` file with clean XML structure.

## 8. Non-functional requirements

- **Zero-Cost Operation:** Must run within free-tier compute, memory (<= 512 MB–16 GB depending on container), and Gemini API rate limits.
- **Privacy by Design:** Zero permanent storage of user documents; automatic deletion after download or 15-minute expiration.
- **Responsiveness & Accessibility:** Usable on desktop and mobile viewports with keyboard navigation and clear progress indicators.
- **Graceful Rate-Limit Handling:** Queue/backoff automatically when Gemini Free Tier RPM/TPM limits are approached, showing real-time chunk progress to the user.

## 9. Acceptance criteria

- User can upload `.docx`, `.pdf`, or paste text and receive a valid, downloadable `.docx`.
- User can upload their own `.docx` template and see its extracted styles applied to their draft.
- User can process a document without a template and receive a consistently formatted `.docx`.
- User can run `format_only`, `typo_only`, or `format_and_typo` across Indonesian and English text.
- `format_only` mode alters zero words of the user's original text.
- `typo_only` and `format_and_typo` produce an accurate diff list of every corrected typo.
- Temporary files in `/tmp` are automatically deleted after download or 15 minutes.
