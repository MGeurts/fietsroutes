// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { LibraryDialog } from "../src/components/LibraryDialog";

it("combineert filters over alle routes en toont meer resultaten op aanvraag", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  HTMLDialogElement.prototype.showModal = vi.fn();
  const container = document.createElement("div");
  const root = createRoot(container);
  const library = Array.from({ length: 10 }, (_, i) => ({
    id: String(i),
    name: i === 9 ? "Caf\u00e9route" : "Bos " + i,
    favorite: i === 0,
    stops: ["1", "2"],
    updatedAt: "2026-12-01",
  }));
  const rows = () => container.querySelectorAll(".library-item");
  const click = async (selector: string) => {
    await act(async () => container.querySelector<HTMLButtonElement>(selector)!.click());
  };
  try {
    await act(async () =>
      root.render(
        <LibraryDialog
          library={library}
          network={null}
          activeId={null}
          onOpen={vi.fn()}
          onPersist={vi.fn()}
          onClose={vi.fn()}
          onDeactivate={vi.fn()}
          onImport={vi.fn()}
          onImportQr={vi.fn()}
        />,
      ),
    );
    expect(rows()).toHaveLength(8);
    await click(".library-more");
    expect(rows()).toHaveLength(10);
    await click(".library-filters button");
    expect(rows()).toHaveLength(1);
    const input = container.querySelector("input")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
        input,
        " CAFE ",
      );
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(container.textContent).toContain("Geen routes gevonden");
    await click(".library-filters button");
    expect(rows()).toHaveLength(1);
    expect(rows()[0].textContent).toContain(library[9].name);
  } finally {
    await act(async () => root.unmount());
  }
});
