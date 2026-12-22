"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";

const HEADLINE_WORDS = [
  { text: "Halaman", variant: "left", delayMs: 140 },
  { text: "Tidak", variant: "right", delayMs: 250 },
  { text: "Ditemukan", variant: "left", delayMs: 360 },
] as const;

const CODE_DIGITS = [
  { digit: "4", variant: "left", delayMs: 40 },
  { digit: "0", variant: "right", delayMs: 110 },
  { digit: "4", variant: "left", delayMs: 180 },
] as const;

const EDITORIAL_NOTES = [
  {
    numeral: "I",
    title: "Alamat halaman berubah atau keliru",
    copy: "Periksa kembali tautan yang Anda salin, atau kembali ke halaman utama ruang kerja.",
    delayMs: 560,
  },
  {
    numeral: "II",
    title: "Sesi dokumen sementara sudah berakhir",
    copy: "Berkas yang diproses hanya bertahan sementara selama 15 menit dan otomatis dibersihkan.",
    delayMs: 660,
  },
] as const;

export function GravityNotFound() {
  const [dropCycle, setDropCycle] = useState(0);

  const replayGravity = () => {
    setDropCycle((current) => current + 1);
  };

  return (
    <div className="not-found-page" data-drop-cycle={dropCycle}>
      <header className="site-header not-found-header">
        <div
          key={`header-${dropCycle}`}
          className="container header-inner gravity-item gravity-settle"
          style={{ ["--gravity-delay" as string]: "0ms" }}
        >
          <Link className="brand-link" href="/" aria-label="TataNaskah Beranda">
            <Image src="/brand/tatanaskah-horizontal.svg" alt="TataNaskah" width={188} height={50} priority />
          </Link>
          <Link className="btn btn-outline btn-sm" href="/#ruang-kerja">
            Buka Ruang Kerja
          </Link>
        </div>
      </header>

      <main className="not-found-main" aria-labelledby="not-found-title">
        <div className="container not-found-container">
          <section key={`sheet-${dropCycle}`} className="not-found-sheet">
            <div className="sheet-margin-rule" aria-hidden="true" />
            <div className="not-found-sheet-body">
              <div
                className="not-found-folio gravity-item gravity-settle"
                style={{ ["--gravity-delay" as string]: "20ms" }}
              >
                <span className="folio-kicker not-found-kicker">Lembar Kosong</span>
                <span className="not-found-code-pill">404</span>
              </div>

              <div className="not-found-code-stage" aria-hidden="true">
                {CODE_DIGITS.map((item, index) => (
                  <span
                    key={`${item.digit}-${index}`}
                    className={`not-found-digit gravity-item gravity-${item.variant}`}
                    style={{ ["--gravity-delay" as string]: `${item.delayMs}ms` }}
                  >
                    {item.digit}
                  </span>
                ))}
              </div>

              <h1 id="not-found-title" className="not-found-headline">
                {HEADLINE_WORDS.map((word, index) => (
                  <React.Fragment key={word.text}>
                    <span
                      className={`gravity-word gravity-item gravity-${word.variant}`}
                      style={{ ["--gravity-delay" as string]: `${word.delayMs}ms` }}
                    >
                      {word.text}
                    </span>
                    {index < HEADLINE_WORDS.length - 1 ? " " : null}
                  </React.Fragment>
                ))}
              </h1>

              <p
                className="not-found-lead gravity-item gravity-settle"
                style={{ ["--gravity-delay" as string]: "460ms" }}
              >
                Tautan mungkin salah, atau sesi dokumen sementara sudah berakhir dan dihapus.
              </p>

              <div className="not-found-notes" aria-label="Kemungkinan penyebab">
                {EDITORIAL_NOTES.map((note) => (
                  <article
                    key={note.numeral}
                    className="not-found-note gravity-item gravity-settle"
                    style={{ ["--gravity-delay" as string]: `${note.delayMs}ms` }}
                  >
                    <span className="not-found-note-num" aria-hidden="true">
                      {note.numeral}
                    </span>
                    <div className="not-found-note-body">
                      <h2>{note.title}</h2>
                      <p>{note.copy}</p>
                    </div>
                  </article>
                ))}
              </div>

              <div
                className="not-found-actions gravity-item gravity-settle"
                style={{ ["--gravity-delay" as string]: "760ms" }}
              >
                <Link href="/" className="btn btn-primary">
                  Kembali ke meja kerja
                </Link>
                <button type="button" className="btn btn-outline" onClick={replayGravity}>
                  Jatuhkan ulang
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="not-found-footer">
        <div
          key={`footer-${dropCycle}`}
          className="container not-found-footer-inner gravity-item gravity-settle"
          style={{ ["--gravity-delay" as string]: "840ms" }}
        >
          <p>TataNaskah: ruang kerja editorial untuk merapikan draf tanpa menghilangkan suara penulis.</p>
          <Link href="/">Beranda</Link>
        </div>
      </footer>
    </div>
  );
}

