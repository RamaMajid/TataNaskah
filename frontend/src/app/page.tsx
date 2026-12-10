export default function HomePage() {
  return (
    <main className="min-h-screen px-5 py-8 sm:px-8 lg:px-12">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl flex-col">
        <header className="flex items-center justify-between border-b border-border pb-5">
          <p className="text-sm font-semibold tracking-tight text-ink">TataNaskah</p>
          <p className="font-mono text-xs text-muted">meja kerja dokumen</p>
        </header>

        <section className="grid flex-1 items-center gap-12 py-16 lg:grid-cols-[1.15fr_0.85fr] lg:gap-20">
          <div>
            <p className="mb-5 font-mono text-xs uppercase tracking-[0.18em] text-primary">Ruang kerja editorial</p>
            <h1 className="max-w-3xl font-serif text-5xl leading-[1.05] tracking-tight text-ink sm:text-6xl">
              Draf rapi, tanpa kehilangan suara penulis.
            </h1>
            <p className="mt-7 max-w-xl text-base leading-8 text-secondary sm:text-lg">
              Siapkan dokumen, pilih acuan format, lalu periksa setiap perubahan sebelum file akhir diunduh.
            </p>
          </div>

          <div className="border border-border bg-surface p-6 shadow-[0_14px_40px_rgba(28,25,23,0.06)] sm:p-8">
            <div className="border-l-2 border-primary pl-5">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">Tahap 1</p>
              <h2 className="mt-3 text-xl font-semibold tracking-tight text-ink">Fondasi siap digunakan</h2>
              <p className="mt-3 text-sm leading-6 text-secondary">
                Validasi file, kontrak API, dan token desain sudah disiapkan. Panel draf akan hadir pada tahap berikutnya.
              </p>
            </div>
          </div>
        </section>

        <footer className="border-t border-border pt-5 text-sm text-muted">
          File diproses sementara dan tidak disimpan permanen.
        </footer>
      </div>
    </main>
  );
}
