# TataNaskah

TataNaskah is a free-tier, privacy-first web application for automatically formatting academic and general documents (**Skripsi/Tesis**, **Jurnal Ilmiah**, and **Penulisan Umum**) and correcting **typos, spelling, and punctuation** in **Bahasa Indonesia** and **English**.

Users can:
1. Choose processing mode: **Format Template Only**, **Fix Typos Only**, or **Format Template + Fix Typos**.
2. Provide a custom `.docx` template, pick a built-in preset template, or let the system **auto-infer and normalize** consistency directly from the uploaded draft when no template is supplied.
3. Submit raw drafts via **`.docx` upload**, **`.pdf` upload**, or **copy-paste plain text**, preview the formatted result directly in the browser, inspect every typo correction in a transparent diff log, and download the final `.docx`.

## Architecture Overview

- `backend/`: Python 3.12+ **FastAPI** modular service handling document extraction (`python-docx`, `PyMuPDF`), `.docx` template style inspection, chunked **Gemini API** structuring/typo correction, `.docx` reconstruction (`docxtpl` / `python-docx`), and ephemeral `/tmp` file shredding.
- `frontend/`: **Next.js (App Router) + TypeScript + Tailwind CSS** web application with client-side `.docx` rendering (`docx-preview`) and interactive typo diff review.
- **Database (Optional/Lightweight):** PostgreSQL on **Supabase Free Tier** for preset template metadata and asynchronous job status tracking (no user drafts are ever persisted in the database).

## Requirements

- Python 3.12+ (`fastapi`, `uvicorn`, `python-docx`, `docxtpl`, `pymupdf`, `google-genai`, `pydantic`)
- Node.js 20+ and npm / pnpm
- Google AI Studio API Key (`GEMINI_API_KEY`) for Gemini Free Tier

## Run Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Backend runs at `http://localhost:8000`. Health endpoint: `GET http://localhost:8000/api/health`.

## Run Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Frontend runs at `http://localhost:5173`. Configure `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api` in `frontend/.env.local`. Never expose `GEMINI_API_KEY` or database credentials in `NEXT_PUBLIC_*` variables.

Checks:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

## Integration & Privacy Foundation

- **Stateless Ephemeral Processing:** Uploaded drafts, custom templates, and generated `.docx` outputs reside strictly in `/tmp/tatanaskah/{job_id}/` and are deleted immediately upon download or after a 15-minute TTL.
- **Client-Side Preview:** `.docx` rendering runs in the user's browser via `docx-preview` to eliminate server-side LibreOffice/PDF conversion overhead on free-tier hosting.
- **Standard JSON Errors:** `{ "error": { "code": "...", "message": "...", "fields": {}, "request_id": "..." } }`.

## Documentation Index

- `AGENTS.md` — Coding agent instructions, track boundaries, and workflow guardrails.
- `docs/PRD.md` — Product requirements, user journeys, and acceptance criteria.
- `docs/ARCHITECTURE.md` — System architecture, free-tier constraints, and AI chunking pipeline.
- `docs/BACKEND.md` — FastAPI modules, REST API contracts, Gemini JSON schemas, and quality gates.
- `docs/FRONTEND.md` — Next.js pages, components, `docx-preview` integration, and diff UX.
- `docs/ERD.md` — PostgreSQL metadata schema and ephemeral retention rules.
- `docs/DESIGN.md` — Editorial UI design tokens, typography, and accessibility guidelines.
- `docs/PHASES.md` — Phased implementation roadmap and exit criteria.
- `docs/TESTING.md` — Pytest, Vitest, Playwright, and bilingual fixture testing strategy.
