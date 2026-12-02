// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { useNetworkLoader } from "../src/useNetworkLoader";
import type { Dataset } from "../src/domain/network";
import type { RouteDraft } from "../src/domain/draft";

const data: Dataset = {
  version: 1,
  fetchedAt: "2026-11-28T12:00:00Z",
  attribution: "Test",
  junctions: ["1", "2"].map((id, i) => ({
    id,
    number: id,
    position: [5 + i / 100, 51],
    network: "Test",
    owner: "Test",
  })),
  edges: [
    {
      id: "a",
      from: "1",
      to: "2",
      coordinates: [
        [5, 51],
        [5.01, 51],
      ],
    },
  ],
  report: { skippedEdges: 0, ambiguousIds: 0, invalidGeometry: 0 },
};
const empty = { ...data, junctions: [], edges: [] };
let root: Root, element: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  element = document.createElement("div");
  root = createRoot(element);
  window.history.replaceState(null, "", "/");
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

function Probe({
  loaded,
  error,
  initial = null,
}: {
  loaded: Parameters<typeof useNetworkLoader>[1];
  error: Parameters<typeof useNetworkLoader>[2];
  initial?: RouteDraft | null;
}) {
  useNetworkLoader(initial, loaded, error);
  return null;
}
function mockData(value: unknown = data) {
  const fetcher = vi.fn(async (path: string) => ({
    ok: true,
    json: async () => (path.includes("nl-limburg") ? empty : value),
  }));
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}
it("valideert laden, consumeert een geldige deellink en herlaadt niet bij een render", async () => {
  const fetcher = mockData(),
    loaded = vi.fn(),
    error = vi.fn();
  window.history.replaceState(null, "", "/#route=1,2&name=Test&other=keep");
  await act(async () => root.render(<Probe loaded={loaded} error={error} />));
  expect(loaded).toHaveBeenCalledOnce();
  expect(loaded.mock.calls[0][1]).toEqual({ ids: ["1", "2"], name: "Test" });
  expect(window.location.hash).toBe("#other=keep");
  expect(error).not.toHaveBeenCalled();
  await act(async () => root.render(<Probe loaded={vi.fn()} error={error} />));
  expect(fetcher).toHaveBeenCalledTimes(2);
});
it("geeft ongeldige data een duidelijke fout zonder een deellink te consumeren", async () => {
  mockData({ ...data, edges: [{ ...data.edges[0], to: "missing" }] });
  const loaded = vi.fn(),
    error = vi.fn();
  window.history.replaceState(null, "", "/#route=1,2");
  await act(async () => root.render(<Probe loaded={loaded} error={error} />));
  expect(loaded).not.toHaveBeenCalled();
  expect(error.mock.calls[0][0]).toContain("trajectaansluiting");
  expect(window.location.hash).toBe("#route=1,2");
});
it("behoudt een ongeldige deellink en blokkeert onherstelbare conceptpunten", async () => {
  mockData();
  const loaded = vi.fn(),
    error = vi.fn();
  window.history.replaceState(null, "", "/#route=1,404");
  await act(async () => root.render(<Probe loaded={loaded} error={error} />));
  expect(error.mock.calls[0][0]).toContain("onbekende knooppunten");
  expect(loaded).not.toHaveBeenCalled();
  expect(window.location.hash).toContain("404");
});
it("meldt HTTP-fouten", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: false })),
  );
  const loaded = vi.fn(),
    error = vi.fn();
  await act(async () => root.render(<Probe loaded={loaded} error={error} />));
  expect(error.mock.calls[0][0]).toContain("niet worden geladen");
  expect(loaded).not.toHaveBeenCalled();
});
it("weigert botsende bron-ID’s na samenvoegen", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => data })),
  );
  const loaded = vi.fn(),
    error = vi.fn();
  await act(async () => root.render(<Probe loaded={loaded} error={error} />));
  expect(loaded).not.toHaveBeenCalled();
  expect(error.mock.calls[0][0]).toContain("dubbel knooppunt-ID");
});
it("beschermt de herstelroute wanneer een bewaard knooppunt ontbreekt", async () => {
  mockData();
  const loaded = vi.fn(),
    error = vi.fn();
  const initial: RouteDraft = {
    version: 1,
    name: "Herstel",
    stops: ["1", "404"],
    activeId: null,
    speed: 20,
    tileLayer: "network",
  };
  await act(async () => root.render(<Probe loaded={loaded} error={error} initial={initial} />));
  expect(loaded).not.toHaveBeenCalled();
  expect(error.mock.calls[0][0]).toContain("knooppunt is niet meer beschikbaar");
  expect(initial.stops).toEqual(["1", "404"]);
});
it("negeert late antwoorden na annuleren, ook wanneer fetch het abortsignaal niet uitvoert", async () => {
  let resolve!: (value: unknown) => void;
  const pending = new Promise((r) => {
    resolve = r;
  });
  const fetcher = vi.fn((_path: string, options: { signal: AbortSignal }) => {
    expect(options.signal.aborted).toBe(false);
    return pending;
  });
  vi.stubGlobal("fetch", fetcher);
  const loaded = vi.fn(),
    error = vi.fn();
  await act(async () => root.render(<Probe loaded={loaded} error={error} />));
  await act(async () => root.render(null));
  expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => resolve({ ok: true, json: async () => empty }));
  expect(loaded).not.toHaveBeenCalled();
  expect(error).not.toHaveBeenCalled();
});
