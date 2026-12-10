# Frontend Track --- TataNaskah

## 1. Ownership

Frontend owns the Next.js + TypeScript web application in `frontend/`:
- Multi-source draft input experience (`.docx` drag-and-drop, `.pdf` drag-and-drop, copy-paste rich/plain text editor).
- Template selection & custom `.docx` template uploader with instant extracted style preview.
- Processing mode toggles (`Format Template`, `Perbaiki Typo`, or `Keduanya`) and language selector (`Otomatis`, `Indonesia`, `Inggris`, `Campuran ID + EN`).
- Job progress tracker (chunk-by-chunk feedback and free-tier cold-start status indicator).
- Client-side `.docx` preview (`docx-preview`) and interactive Typo & Formatting Diff drawer.
- Frontend unit/component tests (`Vitest`) and E2E tests (`Playwright`).

## 2. Technology direction

- **Next.js (App Router) + TypeScript**
- **Tailwind CSS** for styling
- **`docx-preview`** for client-side `.docx` rendering inside an isolated scrollable paper viewport
- **Native `fetch` + `FormData`** (no heavy HTTP wrapper needed)
- **Vitest + React Testing Library + Playwright**

## 3. Suggested directory structure

```text
frontend/
├── src/
│   ├── app/
│   │   ├── layout.tsx           # Editorial font setup, metadata, warm paper canvas
│   │   └── page.tsx             # Main 3-step workspace (Input -> Configure -> Review & Download)
│   ├── components/
│   │   ├── DraftInputPanel.tsx  # Tabs: Upload (.docx/.pdf) vs Copy-Paste Text
│   │   ├── TemplatePicker.tsx   # Custom .docx upload, Preset cards, or Auto-Infer option
│   │   ├── ModeConfigBar.tsx    # Format / Typo / Both toggles + Language + Doc Type
│   │   ├── StyleBadgeCard.tsx   # Displays extracted font, size, spacing, and margins
│   │   ├── JobProgressView.tsx  # Chunk progress bar + Free-Tier queue/cold-start notice
│   │   ├── DocxPreviewPane.tsx  # Client-side docx-preview wrapper with zoom controls
│   │   ├── DiffAuditPanel.tsx   # Filterable Typo Diff list + Formatting summary list
│   │   └── PrivacyBanner.tsx    # 15-minute auto-delete notice + manual "Hapus Sekarang" button
│   ├── hooks/
│   │   ├── use-template-inspect.ts
│   │   └── use-format-job.ts    # Job submission, polling loop, blob download, cleanup
│   ├── lib/
│   │   ├── api-client.ts        # Typed API client matching docs/BACKEND.md
│   │   └── validators.ts        # Client-side file extension, size (15MB/10MB), char count checks
│   └── types/
│       └── api.ts               # Shared TypeScript interfaces for Job, StyleSpec, DiffItem
└── tests/
    ├── components/
    └── e2e/
```

## 4. Key UI behaviors & state flows

### Input & Template Validation

- Validate file extensions (`.docx`, `.pdf`) and sizes (`<= 15 MB` for draft, `<= 10 MB` for template) before uploading.
- When the user selects a custom template `.docx`, immediately call `POST /api/templates/inspect` in the background and display the detected rules (e.g., *Font: Times New Roman 12pt | Spasi: 1.5 | Margin: 4-4-3-3 cm*) so the user has instant confidence the template was read accurately.
- When **"Tanpa Template (Sesuaikan dari File)"** is selected, display a clear explanation: *"Sistem akan membaca gaya dominan dari draf Anda dan menyeragamkan seluruh bagian yang tidak konsisten."*

### Client-Side `.docx` Rendering (`docx-preview`)

- Upon job completion (`status === "completed"`), fetch the binary `.docx` blob from `GET /api/jobs/{job_id}/download` into memory.
- Render the blob inside `DocxPreviewPane` using `docx-preview` (`renderAsync(blob, containerRef.current, undefined, { inWrapper: true, ignoreWidth: false })`).
- Provide zoom controls (`75%`, `100%`, `125%`) and responsive horizontal scrolling on mobile viewports so A4 pages never overflow the screen layout.
- Reuse the already-fetched in-memory blob for the **"Unduh .docx"** button so downloading does not require a second network round-trip.

### Interactive Diff & Formatting Audit

- Show two clear tabs in `DiffAuditPanel`:
  1. **Perbaikan Typo (`diff_items.length`)**: Displays each original sentence with highlighted error tokens and the corrected version, language badge (`ID` / `EN`), and brief reason (e.g., *Ejaan baku KBBI* or *English spelling*).
  2. **Ringkasan Format (`formatting_summary.length`)**: Lists every layout adjustment applied (margins, font normalization, heading hierarchy, section page numbering).

## 5. Frontend quality gates

- `npm run typecheck` and `npm run lint` pass with zero errors.
- Vitest tests cover file size/type validation, mode toggle states, polling state transitions, and diff rendering.
- Playwright E2E verifies full flow with mocked API responses across desktop (`1280x800`) and mobile (`390x844`) viewports.
- No `Blob` URLs or `docx-preview` DOM containers leak on unmount/re-run.
