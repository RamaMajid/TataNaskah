import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TataNaskah | Meja kerja dokumen",
  description: "Rapikan dokumen akademik dan tulisan umum dengan alur yang transparan.",
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }] },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
