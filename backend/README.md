# TataNaskah Backend

Layanan REST API untuk TataNaskah yang dibangun menggunakan **Python 3.12+**, **FastAPI**, **Pydantic v2**, **python-docx**, **PyMuPDF**, dan **Google GenAI (Gemini)**.

## Kemampuan Utama

- **Ekstraksi multi-sumber:** membaca struktur paragraf, inline formatting, dan tabel dari `.docx`, mengekstrak teks dari `.pdf` berbasis teks, serta memecah teks mentah ke representasi dokumen terstruktur.
- **Inspeksi template & preset:** membaca spesifikasi halaman, margin, font, spasi, dan gaya heading dari berkas `.docx` kustom, menyediakan preset bawaan (*Skripsi Standar Indonesia* dan *Jurnal Umum*), atau menyimpulkan gaya dominan dari draf (`auto_infer`).
- **Pemeriksaan typo terukur:** memproses dokumen per potongan (*chunk*) dengan rate limiting, retry backoff, output JSON terstruktur, dan *similarity guard* agar koreksi tidak mengubah gaya bahasa penulis. Jika `GEMINI_API_KEY` tidak diisi, mode `format_only` dan pemetaan struktur rule-based tetap berjalan.
- **Penyusunan ulang `.docx`:** menerapkan aturan gaya, mempertahankan layout asli pada mode `typo_only`, serta mengatur paginasi heading dan pemisahan penomoran halaman Romawi/Arab untuk dokumen jenis `skripsi`.
- **Keamanan & privasi:** validasi magic bytes `.docx`/`.pdf`, perlindungan ZIP bomb, path traversal, dan XXE/DOCTYPE XML; seluruh berkas sementara disimpan di direktori kerja ephemeral dengan TTL 15 menit dan langsung dibersihkan setelah diunduh atau dihapus manual.

## Prasyarat

- **Python 3.12+**
- **pip**

## Instalasi & Menjalankan Secara Lokal

```bash
python -m venv .venv

# Windows (PowerShell)
.venv\Scripts\Activate.ps1

# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Verifikasi layanan aktif dengan membuka `http://localhost:8000/api/health`.

## Variabel Lingkungan

Salin `.env.example` menjadi `.env` lalu sesuaikan sesuai kebutuhan:

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `APP_ENV` | `development` | Lingkungan aplikasi (`development` atau `production`). |
| `APP_VERSION` | `0.1.0` | Versi layanan yang dikembalikan oleh `/api/health`. |
| `GEMINI_API_KEY` | *(kosong)* | API key Google Gemini untuk pemeriksaan typo dan klasifikasi AI. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Nama model Gemini yang digunakan. |
| `DATABASE_URL` | *(kosong)* | Opsional, string koneksi database jika diaktifkan. |
| `CORS_ORIGINS` | `http://localhost:3000,http://localhost:5173` | Daftar origin frontend dipisahkan koma (`CORS_ALLOWED_ORIGINS` juga diterima). |
| `WORKSPACE_ROOT` | `<tempdir>/tatanaskah` | Direktori sementara untuk pemrosesan berkas job. |
| `WORKSPACE_TTL_MINUTES` | `15` | Masa simpan maksimal berkas sementara (dalam menit). |
| `CLEANUP_INTERVAL_SECONDS` | `60` | Interval pembersihan berkas kedaluwarsa (dalam detik). |
| `RATE_LIMIT_ENABLED` | `true` | Mengaktifkan batas permintaan per IP untuk endpoint upload/job. |
| `RATE_LIMIT_JOBS_PER_MINUTE` | `20` | Maksimum permintaan `POST /api/jobs` per IP per menit. |
| `RATE_LIMIT_INSPECT_PER_MINUTE` | `30` | Maksimum permintaan `POST /api/templates/inspect` per IP per menit. |

## Menjalankan dengan Docker

```bash
docker build -t tatanaskah-backend .
docker run --rm -p 7860:7860 --env-file .env tatanaskah-backend
```

Container default mendengarkan port `7860` (dapat diubah lewat environment variable `PORT`). Berkas `app.py` juga disediakan sebagai entrypoint tambahan untuk deployment pada Hugging Face Spaces.

## Ringkasan Endpoint API

Semua endpoint berada di bawah prefix `/api`:

| Method | Endpoint | Keterangan |
| --- | --- | --- |
| `GET` | `/api/health` | Status server, versi, dan ketersediaan konfigurasi AI. |
| `GET` | `/api/templates/presets` | Daftar preset format bawaan beserta ringkasan gayanya. |
| `POST` | `/api/templates/inspect` | Membaca spesifikasi gaya dari berkas `template_file` (`.docx`). |
| `POST` | `/api/jobs` | Membuat job baru (multipart form: `draft_file` atau `raw_text`, `mode`, `template_source`, `language`, `document_type`, serta override gaya opsional). |
| `GET` | `/api/jobs/{job_id}` | Memeriksa progres, ringkasan format, status pemeriksaan typo, teks ekspor bersih, dan daftar `diff_items`. |
| `POST` | `/api/jobs/{job_id}/decisions` | Menerapkan keputusan `accepted`/`rejected` per `diff_id` dan menyusun ulang berkas `.docx` secara instan. |
| `GET` | `/api/jobs/{job_id}/download` | Mengunduh berkas `.docx` hasil (gunakan `?consume=false` untuk pratinjau agar sesi tetap aktif selama TTL). |
| `DELETE` | `/api/jobs/{job_id}` | Menghapus job dan berkas sementara segera. |

### Batas Validasi Default

- Ukuran draf (`.docx` / `.pdf`): maksimal **15 MB**
- Ukuran template kustom (`.docx`): maksimal **10 MB**
- Panjang teks mentah (`raw_text`): maksimal **150.000 karakter**
- Jumlah halaman PDF: maksimal **200 halaman**

## Pengujian

Jalankan seluruh test suite dengan `pytest`:

```bash
pytest
```

## Struktur Folder

```text
backend/
├── app/
│   ├── api/                 # Router FastAPI (health, templates, jobs)
│   ├── schemas/             # Skema Pydantic (job, style, ir, ai, errors)
│   ├── services/            # Validasi, ekstraktor, inspektor template, AI processor, DOCX builder, cleanup
│   ├── templates/presets/   # Berkas .docx preset bawaan
│   ├── config.py            # Konfigurasi environment (Pydantic Settings)
│   └── main.py              # Entrypoint utama FastAPI dan exception handler
├── tests/                   # Suite pytest beserta berkas fixture pengujian
├── app.py                   # Entrypoint wrapper untuk Hugging Face Spaces
├── Dockerfile               # Image produksi Python 3.12 slim
└── requirements.txt         # Daftar dependensi Python
```

