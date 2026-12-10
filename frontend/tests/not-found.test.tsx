import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import NotFound from "@/app/not-found";

vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));

describe("NotFound", () => {
  it("renders 404 message and workspace link", () => {
    render(<NotFound />);
    expect(screen.getByText("404")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Halaman Tidak Ditemukan" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kembali ke meja kerja" })).toHaveAttribute("href", "/");
  });
});
