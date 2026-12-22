import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import NotFound from "@/app/not-found";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({ src, alt, width, height }: { src: string; alt: string; width?: number; height?: number }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} width={width} height={height} />
  ),
}));

describe("NotFound", () => {
  it("renders 404 message, gravity headline words, and workspace link", () => {
    const { container } = render(<NotFound />);
    expect(screen.getByText("404")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Halaman Tidak Ditemukan" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kembali ke meja kerja" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Buka Ruang Kerja" })).toHaveAttribute("href", "/#ruang-kerja");
    expect(container.querySelectorAll(".gravity-word")).toHaveLength(3);
    expect(container.querySelectorAll(".gravity-item").length).toBeGreaterThanOrEqual(9);
  });

  it("replays the full-page gravity animation when requested", () => {
    const { container } = render(<NotFound />);
    const page = container.querySelector(".not-found-page");
    expect(page).toHaveAttribute("data-drop-cycle", "0");

    fireEvent.click(screen.getByRole("button", { name: "Jatuhkan ulang" }));
    expect(page).toHaveAttribute("data-drop-cycle", "1");
  });
});
