import { useEffect, useRef } from "react";
import { parseDataset } from "./domain/datasetValidation";
import { applyNetworkCorrections } from "./domain/networkCorrections";
import { combineRegionalNetworks } from "./domain/regionalNetwork";
import { createNetwork, planRoute, type Network } from "./domain/network";
import { withPauses } from "./domain/pauseStops";
import type { RouteDraft } from "./domain/draft";

interface SharedRoute {
  ids: string[];
  name: string;
}

/** Load and validate before exposing a network or consuming a shared URL. */
export function useNetworkLoader(
  initial: RouteDraft | null,
  onLoaded: (network: Network, shared: SharedRoute | null) => void,
  onError: (message: string) => void,
) {
  const callbacks = useRef({ onLoaded, onError });
  useEffect(() => {
    callbacks.current = { onLoaded, onError };
  }, [onLoaded, onError]);
  useEffect(() => {
    const controller = new AbortController();
    const load = async (path: string) => {
      const response = await fetch(path, { signal: controller.signal });
      if (!response.ok) throw Error(`Het netwerk kon niet worden geladen (${path}).`);
      return parseDataset(await response.json());
    };
    void Promise.all([
      load("/data/netwerk-be-vlaanderen.json"),
      load("/data/netwerk-nl-limburg.json"),
    ])
      .then(([vlaanderen, limburg]) => {
        if (controller.signal.aborted) return;
        const next = createNetwork(
          parseDataset(combineRegionalNetworks(applyNetworkCorrections(vlaanderen), limburg)),
        );
        const parameters = new URLSearchParams(window.location.hash.slice(1));
        const route = parameters.get("route");
        let shared: SharedRoute | null = null;
        if (route) {
          const ids = route.split(",");
          if (ids.length < 2 || ids.length > 200 || ids.some((id) => !next.nodes.has(id)))
            throw Error("Deze deellink bevat onbekende knooppunten.");
          planRoute(next, ids);
          shared = { ids, name: parameters.get("name")?.trim().slice(0, 120) || "Mijn fietsroute" };
        } else if (initial?.stops.length)
          planRoute(withPauses(next, initial.pauses ?? []), initial.stops);
        callbacks.current.onLoaded(next, shared);
        if (shared) {
          const url = new URL(window.location.href);
          parameters.delete("route");
          parameters.delete("name");
          url.hash = parameters.toString();
          window.history.replaceState(null, "", url);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          callbacks.current.onError(
            error instanceof Error ? error.message : "Het netwerk kon niet worden geladen.",
          );
      });
    return () => controller.abort();
  }, [initial]);
}
