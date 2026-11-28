import { useCallback, useEffect, useRef, useState } from "react";
import { fetchApproach } from "./domain/approach";
import { pauseAnchor, withPauses, type PauseStop } from "./domain/pauseStops";
import { planRoute, type Network, type PlannedRoute } from "./domain/network";
import type { TourismPlace } from "./domain/tourism";

interface Options {
  network: Network | null;
  baseNetwork: Network | null;
  route: PlannedRoute | null;
  pauses: PauseStop[];
  stops: string[];
  riding: boolean;
  online: boolean;
}
/** Owns timeout, cancellation and proposal state; accepting remains an explicit route edit. */
export function usePauseProposal({
  network,
  baseNetwork,
  route,
  pauses,
  stops,
  riding,
  online,
}: Options) {
  const [pausePlace, setPausePlace] = useState<TourismPlace | null>(null),
    [pauseMinutes, setPauseMinutes] = useState(20);
  const [pauseProposal, setPauseProposal] = useState<{
    pause: PauseStop;
    stops: string[];
    extra: number;
  } | null>(null);
  const [pauseBusy, setPauseBusy] = useState(false),
    [pauseError, setPauseError] = useState("");
  const pauseTask = useRef<AbortController | null>(null);
  const openPause = useCallback((place: TourismPlace) => {
    pauseTask.current?.abort();
    pauseTask.current = null;
    setPauseBusy(false);
    setPausePlace(place);
    setPauseProposal(null);
    setPauseError("");
  }, []);
  useEffect(() => {
    setPauseProposal(null);
    setPauseBusy(false);
    return () => {
      pauseTask.current?.abort();
      pauseTask.current = null;
    };
  }, [network, route]);
  function closePause() {
    pauseTask.current?.abort();
    pauseTask.current = null;
    setPausePlace(null);
    setPauseBusy(false);
  }
  async function proposePause() {
    if (!network || !baseNetwork || !route || !pausePlace || riding) return;
    setPauseError("");
    setPauseBusy(true);
    pauseTask.current?.abort();
    const controller = new AbortController();
    pauseTask.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 45000);
    try {
      if (!online) throw Error("Voor een nieuwe pauzeverbinding is internet nodig.");
      if (pauses.filter((p) => stops.includes(p.id)).length >= 20 || stops.length >= 200)
        throw Error("Deze route heeft het maximum aantal pauzeplaatsen of punten bereikt.");
      if (pauses.some((p) => stops.includes(p.id) && p.place.id === pausePlace.id))
        throw Error("Deze plaats is al een pauzeplaats.");
      const { anchor, insertAt } = pauseAnchor(network, route, pausePlace);
      const position = network.nodes.get(anchor)!.position;
      const [outward, returning] = await Promise.all([
        fetchApproach(position, pausePlace.position, controller.signal),
        fetchApproach(pausePlace.position, position, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      const pause: PauseStop = {
        id: "9" + Date.now(),
        anchor,
        place: pausePlace,
        minutes: pauseMinutes,
        outward: outward.coordinates,
        returning: returning.coordinates,
      };
      const ids = [...stops.slice(0, insertAt), pause.id, ...stops.slice(insertAt)];
      const next = planRoute(withPauses(baseNetwork, [...pauses, pause]), ids);
      setPauseProposal({ pause, stops: ids, extra: Math.max(0, next.meters - route.meters) });
    } catch (error) {
      if (pauseTask.current === controller)
        setPauseError(
          controller.signal.aborted
            ? "Berekenen duurde te lang. Probeer opnieuw."
            : (error as Error).message,
        );
    } finally {
      window.clearTimeout(timeout);
      if (pauseTask.current === controller) setPauseBusy(false);
    }
  }
  return {
    pausePlace,
    setPausePlace,
    pauseMinutes,
    setPauseMinutes,
    pauseProposal,
    setPauseProposal,
    pauseBusy,
    pauseError,
    setPauseError,
    openPause,
    closePause,
    proposePause,
  };
}
