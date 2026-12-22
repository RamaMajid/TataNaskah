import React from "react";
import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DocxPreviewPane } from "@/components/DocxPreviewPane";
import type { DiffItem } from "@/types/api";

const { renderDocx } = vi.hoisted(() => ({ renderDocx: vi.fn() }));

vi.mock("docx-preview", () => ({ renderAsync: renderDocx }));

const diff = (diffId: string, original: string, corrected: string): DiffItem => ({
  diff_id: diffId,
  block_id: `block-${diffId}`,
  language: "id",
  original,
  corrected,
  reason: "Ejaan baku KBBI",
});

function appendDocx(container: HTMLElement, paragraphs: Array<Array<[string, string]>>) {
  const wrapper = document.createElement("div");
  wrapper.className = "docx-wrapper";
  const page = document.createElement("section");
  page.className = "docx";
  const article = document.createElement("article");
  for (const runs of paragraphs) {
    const paragraph = document.createElement("p");
    for (const [tag, text] of runs) {
      const run = document.createElement(tag);
      run.textContent = text;
      paragraph.append(run);
    }
    article.append(paragraph);
  }
  page.append(article);
  wrapper.append(page);
  container.append(wrapper);
}

describe("marked DOCX preview", () => {
  beforeEach(() => {
    renderDocx.mockReset();
    renderDocx.mockImplementation(async (_blob: Blob, container: HTMLElement) => {
      appendDocx(container, [[
        ["span", "Penulis meng"],
        ["strong", "guna"],
        ["em", "kan data"],
        ["span", " tetap."],
      ]]);
    });
  });

  it("toggles prepared multi-run correction marks without rendering the DOCX again", async () => {
    const item = diff("1", "Penulis mengunakan data tetap.", "Penulis menggunakan data tetap.");
    const items = [item];
    const blob = new Blob(["docx"]);
    const view = render(<DocxPreviewPane blob={blob} loading={false} diffItems={items} markChanges={false} />);

    await waitFor(() => expect(document.querySelectorAll("mark.docx-change-mark")).toHaveLength(3));
    const preview = document.querySelector<HTMLElement>(".docx-preview-container");
    expect(preview).toHaveAttribute("data-mark-changes", "false");
    expect(Array.from(document.querySelectorAll("mark.docx-change-mark"), (mark) => mark.textContent).join(""))
      .toBe("menggunakan");
    expect(document.querySelector(".docx-wrapper p")).toHaveTextContent("Penulis menggunakan data tetap.");
    expect(document.querySelector("mark")?.textContent).not.toContain("data");
    expect(document.querySelector("mark")?.textContent).not.toContain("tetap");

    view.rerender(<DocxPreviewPane blob={blob} loading={false} diffItems={items} markChanges />);

    await waitFor(() => expect(preview).toHaveAttribute("data-mark-changes", "true"));
    expect(renderDocx).toHaveBeenCalledTimes(1);

    const marks = Array.from(document.querySelectorAll<HTMLElement>("mark.docx-change-mark"));
    expect(marks.every((mark) => mark.style.getPropertyValue("--mark-gravity-delay") === "0ms")).toBe(true);
    expect(marks.every((mark) => mark.dataset.gravityVisible === "true")).toBe(true);
  });

  it("pauses off-screen marked words via IntersectionObserver and runs only visible ones", async () => {
    const observed: Element[] = [];
    const callbacks: IntersectionObserverCallback[] = [];
    const disconnect = vi.fn();
    class FakeObserver {
      constructor(cb: IntersectionObserverCallback) { callbacks.push(cb); }
      observe(element: Element) { observed.push(element); }
      unobserve() {}
      disconnect() { disconnect(); }
    }
    vi.stubGlobal("IntersectionObserver", FakeObserver);

    try {
      const item = diff("2", "Penulis mengunakan data tetap.", "Penulis menggunakan data tetap.");
      const { unmount } = render(<DocxPreviewPane blob={new Blob(["docx"])} loading={false} diffItems={[item]} markChanges />);

      await waitFor(() => expect(observed).toHaveLength(3));
      const marks = observed as HTMLElement[];
      expect(marks.every((mark) => mark.dataset.gravityVisible === "false")).toBe(true);

      const notify = callbacks[0];
      expect(notify).toBeTypeOf("function");
      notify(
        [{ target: marks[0], isIntersecting: true } as unknown as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
      expect(marks[0].dataset.gravityVisible).toBe("true");
      expect(marks[1].dataset.gravityVisible).toBe("false");

      unmount();
      expect(disconnect).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps ambiguous and deletion-only diffs in audit and reports their count", async () => {
    renderDocx.mockImplementationOnce(async (_blob: Blob, container: HTMLElement) => {
      appendDocx(container, [
        [["span", "Duplikat benar."]],
        [["span", "Duplikat benar."]],
        [["span", "Kalimat dengan kata."]],
      ]);
    });
    const items = [
      diff("ambiguous", "Duplikat benra.", "Duplikat benar."),
      diff("deletion", "Kalimat dengan ekstra kata.", "Kalimat dengan kata."),
    ];

    const { getByRole } = render(<DocxPreviewPane blob={new Blob(["docx"])} loading={false} diffItems={items} markChanges />);

    await waitFor(() => expect(getByRole("status")).toHaveTextContent(/2 perubahan.*audit/i));
    expect(document.querySelectorAll("mark.docx-change-mark")).toHaveLength(0);
  });

  it("scrolls to and highlights focused diff mark while skipping rejected diffs", async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const item = diff("focus-1", "Penulis mengunakan data tetap.", "Penulis menggunakan data tetap.");
    const blob = new Blob(["docx"]);
    const view = render(
      <DocxPreviewPane blob={blob} loading={false} diffItems={[item]} focusedDiffId="focus-1" markChanges />,
    );

    await waitFor(() => expect(document.querySelectorAll('mark.docx-change-mark[data-diff-id="focus-1"]')).toHaveLength(3));
    await waitFor(() => expect(document.querySelector('mark.docx-change-mark[data-focused="true"]')).toBeTruthy());
    expect(scrollIntoView).toHaveBeenCalled();

    view.rerender(
      <DocxPreviewPane blob={blob} loading={false} diffItems={[item]} rejectedDiffIds={["focus-1"]} markChanges />,
    );
    await waitFor(() => expect(document.querySelectorAll("mark.docx-change-mark")).toHaveLength(0));
  });
});

