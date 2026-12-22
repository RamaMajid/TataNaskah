# TataNaskah Frontend

Antarmuka web editorial untuk TataNaskah yang dibangun dengan **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS**, dan **docx-preview**.

## Fitur Antarmuka

- **Alur kerja 3 tahap terpadu:**
  1. **Siapkan Sumber:** unggah berkas `.docx`/`.pdf`, tempel teks dengan penghitung kata dan karakter langsung, atau coba contoh naskah bawaan.
  2. **Acuan Format:** pilih unggah template `.docx` kustom (disertai kartu ringkasan gaya terdeteksi), preset bawaan dari API, atau penyesuaian otomatis dari draf; atur mode pemrosesan, jenis dokumen, bahasa, serta override font, ukuran huruf, spasi, dan margin.
  3. **Periksa & Unduh:** tampilan progres pemrosesan dengan estimasi waktu, pratinjau dokumen `.docx` langsung di browser (mendukung zoom dan mode penandaan perubahan), panel audit koreksi typo dan ringkasan format, penghitung waktu hapus otomatis, serta unduh `.docx` dan ekspor `.md`/`.txt`/`.html`.
- **Responsif dan aksesibel:** dirancang untuk desktop hingga ponsel, mendukung navigasi keyboard, `aria-live` untuk status pemrosesan, dan menghormati `prefers-reduced-motion`.

## Prasyarat

- **Node.js 20+**
- **npm**
- Backend TataNaskah berjalan (default `http://localhost:8000/api`)

## Instalasi & Menjalankan Secara Lokal

```bash
cp .env.example .env.local
npm install
npm run dev
```

Buka `http://localhost:3000` di browser.

## Variabel Lingkungan

Salin `.env.example` menjadi `.env.local` dan sesuaikan nilai berikut:

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8000/api` | URL root REST API backend TataNaskah (tanpa garis miring di akhir). |

## Perintah Tersedia

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan Next.js. |
| `npm run build` | Membangun bundel produksi Next.js. |
| `npm run start` | Menjalankan hasil build produksi. |
| `npm run typecheck` | Memeriksa tipe TypeScript (`tsc --noEmit`). |
| `npm run lint` | Menjalankan ESLint pada kode sumber. |
| `npm run test` | Menjalankan seluruh pengujian unit dan komponen sekali jalan (Vitest). |
| `npm run test:watch` | Menjalankan Vitest dalam mode watch. |

## Struktur Folder

```text
frontend/
├── public/brand/         # Aset logo horizontal dan ikon TataNaskah
├── src/
│   ├── app/              # Halaman App Router (layout, beranda, 404, globals.css)
│   ├── components/       # Panel input, pemilih template, progres, pratinjau DOCX, audit diff, 404
│   ├── hooks/            # Hook polling job dan inspeksi template
│   ├── lib/              # Klien API, validator berkas/teks, dan contoh naskah
│   └── types/            # Definisi tipe kontrak API
└── tests/                # Suite pengujian Vitest & Testing Library
```
