import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import HomePage from "@/app/page";

describe("responsive workspace structure", () => {
  it("keeps all three workflow tabs in one accessible tablist", () => {
    const { container } = render(<HomePage />);
    const tablist = container.querySelector('[role="tablist"]');
    const tabs = tablist?.querySelectorAll('[role="tab"]');

    expect(tablist).toBeTruthy();
    expect(tabs).toHaveLength(3);
    expect(Array.from(tabs ?? []).map((tab) => tab.textContent?.trim())).toEqual([
      "1Siapkan Sumber",
      "2Acuan Format",
      "3Periksa & Unduh",
    ]);
  });

  it("renders selected workspace panel and uses the compact Concept B brand", () => {
    const { container } = render(<HomePage />);

    expect(container.querySelector("#panel-step-1")).not.toHaveAttribute("hidden");
    expect(container.querySelector("#panel-step-2")).toHaveAttribute("hidden");
    expect(container.querySelector("#panel-step-3")).toHaveAttribute("hidden");
    expect(container.querySelector('.brand-link img')).toHaveAttribute("src", "/brand/tatanaskah-horizontal.svg");
    expect(container.querySelector(".site-nav")).not.toHaveTextContent("Papan Logo");
  });
});
