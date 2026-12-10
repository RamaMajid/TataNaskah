# Panduan Deployment Gratis TataNaskah

Panduan ini memakai arsitektur dua layanan:

- **Backend FastAPI** di Hugging Face Spaces (Docker) atau Render.
- **Frontend Next.js** di Cloudflare Pages atau Vercel.

Dokumen dan hasil hanya disimpan sementara di filesystem container pada `/tmp/tatanaskah`. Jangan gunakan deployment ini sebagai penyimpanan dokumen permanen.

## 1. Persiapan lokal

```bash
git clone <URL_REPOSITORY>
cd TataNaskah
```

Buat file environment lokal. Jangan commit file ini:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Isi `backend/.env`:

```dotenv
APP_ENV=production
APP_VERSION=0.1.0
GEMINI_API_KEY=<kunci-Google-AI-Studio>
GEMINI_MODEL=gemini-3.5-flash-lite
CORS_ORIGINS=https://<frontend-production>.pages.dev,https://<frontend-production>.vercel.app
WORKSPACE_ROOT=/tmp/tatanaskah
WORKSPACE_TTL_MINUTES=15
CLEANUP_INTERVAL_SECONDS=60
```

`CORS_ORIGINS` adalah daftar origin yang dipisahkan koma. Isi origin lengkap, termasuk `https://`, tanpa path dan tanpa wildcard. Contoh `*.pages.dev` tidak diterima sebagai wildcard oleh middleware CORS; tambahkan URL deployment yang benar-benar dipakai. Preview domain perlu ditambahkan eksplisit jika ingin dipakai.

Isi `frontend/.env.local`:

```dotenv
NEXT_PUBLIC_API_BASE_URL=https://<backend-production>/api
```

Jangan pernah menaruh `GEMINI_API_KEY`, `DATABASE_URL`, atau secret backend pada variabel `NEXT_PUBLIC_*`.

## 2. Deploy backend

### Opsi A — Hugging Face Spaces, Docker SDK

1. Buat Space baru di Hugging Face.
2. Pilih **Docker** sebagai SDK dan tier gratis.
3. Salin isi folder `backend/` ke Space, termasuk `Dockerfile` dan `requirements.txt`.
4. Atur Secrets/Variables pada Settings Space:

   | Nama | Jenis | Nilai |
   | --- | --- | --- |
   | `APP_ENV` | Variable | `production` |
   | `APP_VERSION` | Variable | `0.1.0` |
   | `GEMINI_API_KEY` | Secret | API key Google AI Studio |
   | `GEMINI_MODEL` | Variable | `gemini-3.5-flash-lite` |
   | `CORS_ORIGINS` | Variable | URL frontend production |
   | `WORKSPACE_ROOT` | Variable | `/tmp/tatanaskah` |
   | `WORKSPACE_TTL_MINUTES` | Variable | `15` |
   | `CLEANUP_INTERVAL_SECONDS` | Variable | `60` |

5. Tunggu build dan startup selesai. Container memakai port `7860` secara default.
6. Cek:

```bash
curl https://<space>.hf.space/api/health
```

Respons sehat:

```json
{"status":"ok","version":"0.1.0","ai_available":true}
```

Jika `ai_available` `false`, periksa Secret `GEMINI_API_KEY`, bukan frontend.

### Opsi B — Render Free Web Service

1. Buat **Web Service** baru dari repository.
2. Set **Root Directory** ke `backend`.
3. Pilih runtime **Docker**.
4. Render memakai `PORT` yang disediakan platform. Dockerfile membaca `PORT` tersebut; fallback lokal adalah `7860`.
5. Tambahkan Environment Variables:

   | Nama | Nilai |
   | --- | --- |
   | `APP_ENV` | `production` |
   | `APP_VERSION` | `0.1.0` |
   | `GEMINI_API_KEY` | API key Google AI Studio |
   | `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
   | `CORS_ORIGINS` | URL frontend production |
   | `WORKSPACE_ROOT` | `/tmp/tatanaskah` |
   | `WORKSPACE_TTL_MINUTES` | `15` |
   | `CLEANUP_INTERVAL_SECONDS` | `60` |

6. Setelah deploy, cek:

```bash
curl https://<service>.onrender.com/api/health
```

Render Free dapat sleep saat tidak ada traffic. Request pertama setelah idle dapat lambat karena cold start.

## 3. Deploy frontend

### Opsi A — Cloudflare Pages

1. Buat project Pages dari repository.
2. Set **Root directory** ke `frontend`.
3. Build command: `npm run build`.
4. Framework preset: Next.js sesuai dukungan akun Pages. Jika adapter Next.js tidak tersedia pada project, gunakan Vercel untuk deployment Next.js App Router.
5. Tambahkan variable:

```dotenv
NEXT_PUBLIC_API_BASE_URL=https://<backend-production>/api
```

6. Deploy, lalu salin URL production Pages ke `CORS_ORIGINS` backend.

### Opsi B — Vercel

1. Import repository ke Vercel.
2. Set **Root Directory** ke `frontend`.
3. Framework preset: **Next.js**.
4. Build command: `npm run build`.
5. Tambahkan Environment Variable:

```dotenv
NEXT_PUBLIC_API_BASE_URL=https://<backend-production>/api
```

6. Deploy, lalu tambahkan URL Vercel production ke `CORS_ORIGINS` backend.
7. Redeploy backend setelah origin final diketahui.

## 4. Verifikasi setelah deployment

Jalankan pemeriksaan berikut:

```bash
curl https://<backend-production>/api/health
```

Buka frontend dan uji alur:

1. Tempel teks Indonesia dengan typo `mengunakan`.
2. Pilih `Format + Typo`, bahasa `Bahasa Indonesia`, dan `Tanpa template`.
3. Jalankan pemrosesan.
4. Pastikan status selesai, `diff_items` menampilkan `mengunakan` menjadi `menggunakan`, preview tampil, dan unduhan `.docx` berhasil.
5. Pastikan tombol hapus sesi menghapus job.

Untuk pemeriksaan lokal:

```bash
cd backend
pytest -v
cd ../frontend
npm run typecheck
npm run lint
npm run test
npm run build
```

## 5. Catatan operasional Free Tier

- **Cold start:** Render dan layanan gratis sejenis dapat menghentikan container saat idle. Health check pertama atau job pertama dapat memerlukan waktu lebih lama.
- **Filesystem ephemeral:** `/tmp` dapat hilang saat restart/redeploy. Ini sesuai desain privasi; jangan menyimpan dokumen penting di sana.
- **Batas Gemini:** Google AI Studio Free Tier memiliki batas RPM, TPM, dan kuota harian yang dapat berubah. Chunking dan retry sudah dipakai backend, tetapi job besar tetap dapat antre atau jatuh ke fallback rule-based.
- **Pemantauan:** pantau usage dan rate limit pada Google AI Studio, log deployment, serta endpoint `/api/health`. Jangan menulis isi dokumen atau API key ke log.
- **CORS:** gunakan origin HTTPS production yang tepat. Jangan mengaktifkan `*` bersama credentials.
- **Biaya:** layanan free tier dapat memiliki batas tidur, bandwidth, build minutes, atau kuota AI. Batas provider dapat berubah; cek halaman pricing/provider sebelum membuka akses publik.
