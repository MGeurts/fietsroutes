// @vitest-environment jsdom
import L from "leaflet";
import { afterEach, expect, it, vi } from "vitest";
import { retryFailedTiles } from "../src/components/tileRetry";

afterEach(() => vi.useRealTimers());

it("herlaadt mislukte tegels maximaal drie keer en stopt bij verwijderen van de laag", () => {
  vi.useFakeTimers();
  const layer = L.tileLayer("https://example.com/{z}/{x}/{y}");
  const stop = retryFailedTiles(layer);
  const tile = document.createElement("img");
  tile.src = "https://example.com/14/1/2";
  for (let count = 1; count <= 3; count++) {
    layer.fire("tileerror", { tile });
    vi.runAllTimers();
    expect(tile.src).toContain(`tileRetry=${count}`);
  }
  layer.fire("tileerror", { tile });
  expect(vi.getTimerCount()).toBe(0);
  const next = document.createElement("img");
  next.src = "https://example.com/14/1/3";
  layer.fire("tileerror", { tile: next });
  stop();
  vi.runAllTimers();
  expect(next.src).toBe("https://example.com/14/1/3");
});

it("annuleert herladen voor tegels die buiten beeld raken of alsnog laden", () => {
  vi.useFakeTimers();
  const layer = L.tileLayer("https://example.com/{z}/{x}/{y}");
  const stop = retryFailedTiles(layer);
  for (const event of ["tileunload", "tileabort", "tileload"]) {
    const tile = document.createElement("img");
    tile.src = "https://example.com/14/1/2";
    layer.fire("tileerror", { tile });
    layer.fire(event, { tile });
    vi.runAllTimers();
    expect(tile.src).not.toContain("tileRetry");
  }
  stop();
});
