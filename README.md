# TataNaskah

TataNaskah adalah aplikasi web untuk merapikan format naskah akademik dan tulisan umum (skripsi, artikel jurnal, laporan) sekaligus memeriksa salah ketik dalam bahasa Indonesia dan Inggris tanpa mengubah gaya bahasa asli penulis.

[Buka Aplikasi TataNaskah](https://tatanaskah-frontend.rifkirama34.workers.dev/)

## Fitur Utama

- **Tiga sumber masukan draf:** unggah berkas `.docx`, unggah `.pdf` berbasis teks (bukan hasil pindai gambar), atau tempel teks langsung.
- **Tiga mode pemrosesan:**
  | Mode | Kegunaan |
  | --- | --- |
  | **Format + Typo** | Menata format naskah sekaligus memeriksa ejaan, kapitalisasi, dan tanda baca secara transparan. |
  | **Format Template Saja** | Menyeragamkan tata letak berdasarkan template atau aturan gaya tanpa mengubah satu kata pun dari teks asli. |
  | **Perbaiki Typo Saja** | Mempertahankan tata letak `.docx` yang sudah ada dan hanya memeriksa salah ketik serta tanda baca. |
- **Acuan format fleksibel:** unggah template `.docx` sendiri (gaya dibaca otomatis), pilih preset bawaan (*Skripsi Standar Indonesia* atau *Jurnal Umum*), atau biarkan sistem menyesuaikan gaya dominan dari draf, lengkap dengan pengaturan font, ukuran huruf, spasi baris, dan margin.
- **Pratinjau dan audit transparan:** pratinjau halaman `.docx` langsung di browser, mode penandaan perubahan, serta panel audit yang menampilkan teks sebelum, sesudah, dan alasan koreksi.
- **Ekspor multi-format:** unduh hasil utama sebagai `.docx`, serta ekspor teks sebagai `.md`, `.txt`, dan `.html`.
- **Penyimpanan sementara:** berkas hanya diproses di direktori sementara selama maksimal 15 menit dan langsung dihapus saat diunduh atau ketika pengguna menekan **Hapus Sesi Sekarang**.

## Struktur Repositori

```text
TataNaskah/
├── frontend/   # Aplikasi web Next.js (App Router, TypeScript, Tailwind CSS)
└── backend/    # REST API FastAPI (ekstraksi dokumen, inspeksi template, koreksi Gemini, builder DOCX)
```

Panduan teknis masing-masing layanan tersedia di:
- [frontend/README.md](./frontend/README.md)
- [backend/README.md](./backend/README.md)

## Menjalankan Secara Lokal

### Prasyarat

- **Python 3.12+** (untuk backend)
- **Node.js 20+** dan **npm** (untuk frontend)
- **Gemini API Key** (opsional: tanpa API key, mode *Format Template Saja* dan pemetaan struktur rule-based tetap berjalan normal)

### 1. Jalankan Backend

```bash
cd backend
python -m venv .venv
# Windows (PowerShell): .venv\Scripts\Activate.ps1
# macOS / Linux:       source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Server API akan aktif di `http://localhost:8000` dengan pemeriksaan status di `http://localhost:8000/api/health`.

### 2. Jalankan Frontend

Buka terminal baru:

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Aplikasi dapat diakses melalui `http://localhost:3000`. Pastikan `NEXT_PUBLIC_API_BASE_URL` di `frontend/.env.local` mengarah ke `http://localhost:8000/api`.

## Batasan Masukan

- Berkas draf (`.docx` atau `.pdf`): maksimal **15 MB** (PDF maksimal **200 halaman** berbasis teks).
- Berkas template kustom (`.docx`): maksimal **10 MB**.
- Teks tempel langsung: maksimal **150.000 karakter**.
