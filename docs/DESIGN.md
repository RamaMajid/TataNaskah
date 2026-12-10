# Design System & Experience --- TataNaskah

## 1. Design direction

TataNaskah should feel like a calm, crisp **editorial publishing desk**: trustworthy, distraction-free, legible, and approachable for students and researchers working under deadlines.

Visual keywords:
- Warm archival paper canvas (`#FAF8F5`) paired with crisp white document cards (`#FFFFFF`).
- Deep editorial ink (`#1C1917`) for high-contrast reading.
- Academic cobalt/indigo (`#1D4ED8`) for primary actions and structural formatting highlights.
- Emerald sage (`#15803D`) and soft amber (`#B45309`) for transparent typo correction diffs (`original` vs. `corrected`).
- Generous whitespace, clear step progression, and zero visual clutter.

## 2. Color tokens

```css
:root {
  --bg-canvas: #FAF8F5;
  --bg-surface: #FFFFFF;
  --bg-subtle: #F3EFEA;
  --border-default: #E5DFD7;
  --text-primary: #1C1917;
  --text-secondary: #57534E;
  --text-muted: #78716C;

  --primary: #1D4ED8;
  --primary-hover: #1E40AF;
  --primary-soft: #EFF6FF;

  --diff-del-bg: #FEF2F2;
  --diff-del-text: #B91C1C;
  --diff-add-bg: #F0FDF4;
  --diff-add-text: #15803D;

  --status-warning-bg: #FFFBEB;
  --status-warning-text: #B45309;
}
```

## 3. Typography

- **UI Interface:** `Inter` or `Plus Jakarta Sans` (clean geometric/humanist sans-serif for controls, progress steps, and diff reasons).
- **Document & Diff Snippets:** `Source Serif 4` or `Merriweather` option for reading prose snippets comfortably, alongside monospace (`JetBrains Mono`) for style specs (e.g., `12pt • 1.5x • 4-4-3-3 cm`).
- Maintain strict WCAG AA contrast (`>= 4.5:1`) for all body and diff text.

## 4. Core UI surfaces

### 4.1 Workspace Step 1: Draf & Template

- Two-column balanced card layout on desktop (stacked on mobile):
  - **Left Card — Sumber Tulisan:** Drag-and-drop dropzone accepting `.docx` and `.pdf` (max 15 MB) with a clean tab switch to **Tempel Teks (Copy-Paste)** featuring live word/character counter.
  - **Right Card — Acuan Template:** Three clear radio cards:
    1. **Unggah Template Sendiri (`.docx`)** — reveals template dropzone and instant `StyleBadgeCard` once inspected.
    2. **Pilih Preset Bawaan** — dropdown/cards for *Skripsi Indonesia*, *Jurnal Umum*, *Laporan Formal*.
    3. **Tanpa Template (Sesuaikan dari File)** — explains automatic style harmonization.

### 4.2 Workspace Step 2: Mode Pemrosesan & Bahasa

- Compact, tactile segmented controls:
  - **Mode:** `Format + Typo (Rekomendasi)` | `Format Template Saja` | `Perbaiki Typo Saja`
  - **Jenis Dokumen:** `Skripsi / Tesis` | `Jurnal Ilmiah` | `Penulisan Umum`
  - **Bahasa Pemeriksaan:** `Deteksi Otomatis` | `Bahasa Indonesia` | `English` | `Campuran (ID + EN)`
- Prominent primary CTA button: **"Rapikan Dokumen Sekarang"**.

### 4.3 Processing State (Free-Tier Transparent Feedback)

- Displays deterministic progress bar (`Mengekstrak dokumen...` -> `Memeriksa bagian 2 dari 6...` -> `Menyusun file .docx...`).
- If the free-tier server is waking from cold start or pacing Gemini API rate limits, shows a calm status message (*"Server gratis sedang memproses antrean bagian teks agar tidak terkena limit API..."*) so the user knows the app has not frozen.

### 4.4 Workspace Step 3: Split-Screen Preview & Audit Diff

- **Top Action Bar:** Document filename, `StyleBadgeCard` summary, privacy countdown badge (*"File otomatis dihapus dalam 14:32"*), **"Hapus Sekarang"** secondary button, and primary **"Unduh .docx"** button.
- **Left Pane (60% width on desktop):** `DocxPreviewPane` rendering the actual formatted `.docx` pages via `docx-preview` with zoom controls.
- **Right Pane (40% width on desktop):** `DiffAuditPanel` with two tabs:
  - **Perbaikan Typo:** Cards showing original text (red highlight), corrected text (green highlight), language pill (`ID` / `EN`), and concise reason.
  - **Aturan Format Diterapkan:** Checklist of layout rules applied.

## 5. Responsive & accessibility requirements

- Mobile-first stacked layout (`< 1024px`) where Preview and Diff tabs switch cleanly without horizontal page overflow.
- Full keyboard navigation for file dropzones, mode toggles, and diff tabs.
- Live ARIA region (`aria-live="polite"`) announcing job progress and completion to screen readers.
- Respect `prefers-reduced-motion` on progress bars and panel transitions.
