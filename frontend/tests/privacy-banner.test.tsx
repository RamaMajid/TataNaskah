import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PrivacyBanner } from "@/components/PrivacyBanner";

describe("PrivacyBanner", () => {
  it("shows expiry notice and forwards session deletion", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(<PrivacyBanner expiresAt={new Date(Date.now() + 90_000).toISOString()} deleting={false} onDelete={onDelete} />);
    expect(screen.getByText(/File diproses sementara/u)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Hapus Sesi Sekarang" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("disables deletion while request is running", () => {
    render(<PrivacyBanner expiresAt={null} deleting onDelete={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Menghapus..." })).toBeDisabled();
  });
});
