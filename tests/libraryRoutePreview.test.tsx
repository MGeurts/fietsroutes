// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { LibraryRoutePreview } from "../src/components/LibraryRoutePreview";
import { createNetwork, planRoute, type Dataset } from "../src/domain/network";
import type { SavedRoute } from "../src/domain/storage";

it("toont berekende afstand, profielgebonden fietstijd, traject en terugval bij ontbrekende punten", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const data: Dataset = {
    version: 1,
    fetchedAt: "",
    attribution: "",
    report: { skippedEdges: 0, ambiguousIds: 0, invalidGeometry: 0 },
    junctions: [
      { id: "1", number: "1", position: [4, 51], network: "Test", owner: "Test" },
      { id: "2", number: "2", position: [4.1, 51], network: "Test", owner: "Test" },
    ],
    edges: [
      {
        id: "a",
        from: "1",
        to: "2",
        coordinates: [
          [4, 51],
          [4.05, 51.01],
          [4.1, 51],
        ],
      },
    ],
  };
  const network = createNetwork(data);
  const route: SavedRoute = {
    id: "test",
    name: "Bosroute",
    stops: ["1", "2"],
    speed: 15,
    favorite: false,
    updatedAt: "2026-12-02",
  };
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    await act(async () => root.render(<LibraryRoutePreview network={network} route={route} />));
    const planned = planRoute(network, route.stops);
    expect(container.textContent).toContain(
      `${(planned.meters / 1000).toLocaleString("nl-BE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`,
    );
    expect(container.textContent).toContain(`${Math.round((planned.meters / 1000 / 15) * 60)} min`);
    expect(container.querySelector("svg")?.getAttribute("aria-label")).toContain("Bosroute");
    expect(container.querySelectorAll("circle")).toHaveLength(2);
    expect(container.querySelectorAll("path")[1].getAttribute("d")).not.toContain("NaN");
    await act(async () =>
      root.render(<LibraryRoutePreview network={network} route={{ ...route, speed: undefined }} />),
    );
    expect(container.textContent).toContain(`${Math.round((planned.meters / 1000 / 20) * 60)} min`);
    await act(async () =>
      root.render(
        <LibraryRoutePreview network={network} route={{ ...route, stops: ["1", "999"] }} />,
      ),
    );
    expect(container.textContent).toBe("Routegegevens niet beschikbaar");
    expect(container.querySelector("svg")).toBeNull();
    await act(async () => root.render(<LibraryRoutePreview network={null} route={route} />));
    expect(container.textContent).toBe("Routegegevens laden…");
  } finally {
    await act(async () => root.unmount());
  }
});
