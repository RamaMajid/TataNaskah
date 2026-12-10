import React from "react";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="app-shell flex min-h-screen items-center" aria-labelledby="not-found-title">
      <section className="editor-card w-full max-w-2xl">
        <p className="section-kicker">404</p>
        <p className="mono-note mt-2 text-muted">halaman kosong</p>
        <h1 id="not-found-title" className="mt-4 font-serif text-5xl font-semibold tracking-tight text-ink sm:text-7xl">Halaman Tidak Ditemukan</h1>
        <p className="mt-5 max-w-xl font-serif text-lg leading-8 text-secondary">Tautan mungkin salah, atau sesi dokumen sementara sudah berakhir dan dihapus.</p>
        <Link href="/" className="primary-button mt-8 inline-flex items-center">Kembali ke meja kerja</Link>
      </section>
    </main>
  );
}
