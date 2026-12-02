// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { useViewportHeight } from "../src/useViewportHeight";

it("houdt de app binnen de zichtbare schermruimte bij browserbalken, rotatie en zoomen", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const viewport = Object.assign(new EventTarget(), { height: 720, scale: 1 });
  vi.stubGlobal("visualViewport", viewport);
  vi.stubGlobal("innerHeight", 800);
  const element = document.createElement("div");
  const root = createRoot(element);
  function Probe() {
    return <span>{useViewportHeight()}</span>;
  }
  try {
    await act(async () => root.render(<Probe />));
    expect(element.textContent).toBe("720");
    viewport.height = 780;
    await act(async () => viewport.dispatchEvent(new Event("resize")));
    expect(element.textContent).toBe("780");
    viewport.scale = 2;
    viewport.height = 390;
    await act(async () => viewport.dispatchEvent(new Event("resize")));
    expect(element.textContent).toBe("780");
    viewport.scale = 1;
    viewport.height = 800;
    vi.stubGlobal("innerHeight", 400);
    await act(async () => window.dispatchEvent(new Event("resize")));
    expect(element.textContent).toBe("400");
    vi.stubGlobal("visualViewport", undefined);
    vi.stubGlobal("innerHeight", 700);
    await act(async () => window.dispatchEvent(new Event("resize")));
    expect(element.textContent).toBe("700");
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
