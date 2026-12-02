// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { usePauseProposal } from "../src/usePauseProposal";
import * as approach from "../src/domain/approach";
import { createNetwork, planRoute } from "../src/domain/network";
import type { TourismPlace } from "../src/domain/tourism";

const network = createNetwork({
  version: 1,
  fetchedAt: "",
  attribution: "",
  report: { skippedEdges: 0, ambiguousIds: 0, invalidGeometry: 0 },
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
});
const route = planRoute(network, ["1", "2"]);
const place: TourismPlace = {
  id: "node/1",
  name: "Café",
  kind: "Café",
  category: "food",
  position: [5, 51.001],
};
let root: Root, element: HTMLDivElement, proposal: ReturnType<typeof usePauseProposal>;
function Probe({ online = true }: { online?: boolean }) {
  proposal = usePauseProposal({
    network,
    baseNetwork: network,
    route,
    stops: route.stops,
    pauses: [],
    online,
    riding: false,
  });
  return null;
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  element = document.createElement("div");
  root = createRoot(element);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it("doet offline geen routeringsverzoek en houdt de werkroute intact", async () => {
  const fetcher = vi.spyOn(approach, "fetchApproach");
  await act(async () => root.render(<Probe online={false} />));
  await act(async () => proposal.openPause(place));
  await act(async () => proposal.proposePause());
  expect(fetcher).not.toHaveBeenCalled();
  expect(proposal.pauseError).toContain("internet");
  expect(proposal.pauseProposal).toBeNull();
  expect(route.stops).toEqual(["1", "2"]);
});
it("annuleert bij een andere plaats en negeert een laat antwoord", async () => {
  const resolvers: (() => void)[] = [],
    signals: AbortSignal[] = [];
  vi.spyOn(approach, "fetchApproach").mockImplementation((from, to, signal) => {
    signals.push(signal!);
    return new Promise((resolve) =>
      resolvers.push(() => resolve({ coordinates: [from, to], meters: 100 })),
    );
  });
  await act(async () => root.render(<Probe />));
  await act(async () => proposal.openPause(place));
  let task!: Promise<void>;
  await act(async () => {
    task = proposal.proposePause();
  });
  expect(proposal.pauseBusy).toBe(true);
  await act(async () => proposal.openPause({ ...place, id: "node/2", name: "Andere plaats" }));
  expect(signals.every((signal) => signal.aborted)).toBe(true);
  await act(async () => {
    resolvers.forEach((resolve) => resolve());
    await task;
  });
  expect(proposal.pausePlace?.name).toBe("Andere plaats");
  expect(proposal.pauseProposal).toBeNull();
  expect(proposal.pauseBusy).toBe(false);
});
it("begrenst de wachttijd en herstelt de bediening na een timeout", async () => {
  vi.useFakeTimers();
  vi.spyOn(approach, "fetchApproach").mockImplementation(
    (_from, _to, signal) =>
      new Promise((_resolve, reject) => {
        signal!.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      }),
  );
  await act(async () => root.render(<Probe />));
  await act(async () => proposal.openPause(place));
  let task!: Promise<void>;
  await act(async () => {
    task = proposal.proposePause();
  });
  await act(async () => {
    vi.advanceTimersByTime(45000);
    await task;
  });
  expect(proposal.pauseBusy).toBe(false);
  expect(proposal.pauseError).toContain("te lang");
  expect(proposal.pauseProposal).toBeNull();
});
