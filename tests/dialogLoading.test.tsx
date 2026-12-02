// @vitest-environment jsdom
import { act, lazy, Suspense, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DialogLoadBoundary } from "../src/components/DialogLoadBoundary";

let root: Root, element: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  HTMLDialogElement.prototype.showModal = vi.fn();
  element = document.createElement("div");
  root = createRoot(element);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.restoreAllMocks();
});
it("behoudt de kaart tijdens het laden en toont het venster zodra de chunk beschikbaar is", async () => {
  let resolve!: (value: { default: ComponentType }) => void;
  const Window = lazy(
    () =>
      new Promise<{ default: ComponentType }>((r) => {
        resolve = r;
      }),
  );
  await act(async () =>
    root.render(
      <>
        <div id="map">Kaart</div>
        <DialogLoadBoundary onClose={vi.fn()}>
          <Suspense fallback={<p role="status">Laden</p>}>
            <Window />
          </Suspense>
        </DialogLoadBoundary>
      </>,
    ),
  );
  const map = element.querySelector("#map");
  expect(element.textContent).toContain("Laden");
  await act(async () => resolve({ default: () => <h2>Mijn routes</h2> }));
  expect(element.textContent).toContain("Mijn routes");
  expect(element.querySelector("#map")).toBe(map);
});
it("vangt een mislukte chunk op zonder de kaart te verwijderen en biedt sluiten aan", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const close = vi.fn(),
    Broken = lazy(async () => {
      throw Error("Chunk offline");
    });
  await act(async () =>
    root.render(
      <>
        <div id="map">Kaart</div>
        <DialogLoadBoundary onClose={close}>
          <Suspense fallback={<p>Laden</p>}>
            <Broken />
          </Suspense>
        </DialogLoadBoundary>
      </>,
    ),
  );
  expect(element.textContent).toContain("Venster niet beschikbaar");
  expect(element.querySelector("#map")).not.toBeNull();
  await act(async () => element.querySelector<HTMLButtonElement>("button")!.click());
  expect(close).toHaveBeenCalled();
});
