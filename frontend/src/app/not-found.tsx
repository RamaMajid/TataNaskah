import React from "react";
import type { Metadata } from "next";

import { GravityNotFound } from "@/components/GravityNotFound";

export const metadata: Metadata = {
  title: "404 | Halaman Tidak Ditemukan | TataNaskah",
  description: "Halaman yang Anda cari tidak tersedia atau sesi dokumen sementara sudah berakhir.",
};

export default function NotFound() {
  return <GravityNotFound />;
}
