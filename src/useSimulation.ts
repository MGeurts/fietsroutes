import { useEffect, useMemo, useState } from "react";
import { bearingBetween } from "./domain/heading";
import {
  distance,
  routeProgress,
  type Network,
  type PlannedRoute,
  type Position,
} from "./domain/network";

// Follow the ordered geometry, including the return leg on shared roads.
export function simulationTrack(route: PlannedRoute, network: Network) {
  const segments: { a: Position; b: Position; start: number; end: number }[] = [];
  const ends: { id: string; meters: number }[] = [];
  let meters = 0;
  for (const step of route.steps) {
    for (let i = 1; i < step.coordinates.length; i++) {
      const a = step.coordinates[i - 1],
        b = step.coordinates[i];
      const length = distance(a, b);
      if (!length) continue;
      segments.push({ a, b, start: meters, end: meters + length });
      meters += length;
    }
    if (network.nodes.get(step.to)?.number) ends.push({ id: step.to, meters });
  }
  return (at: number) => {
    let lo = 0,
      hi = segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (segments[mid].end <= at) lo = mid + 1;
      else hi = mid;
    }
    const { a, b, start, end } = segments[lo];
    const t = Math.max(0, Math.min(1, (at - start) / (end - start)));
    const location: Position = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return {
      location,
      heading: bearingBetween(a, b),
      progress: routeProgress(route.meters, at, 0, ends),
    };
  };
}

export function useSimulation(route: PlannedRoute | null, network: Network | null, speed: number) {
  const [session, setSession] = useState<{
    meters: number;
    paused: boolean;
    rate: number;
    start: number;
  } | null>(null);
  const active = !!session;
  const track = useMemo(
    () => (active && route && network ? simulationTrack(route, network) : null),
    [active, route, network],
  );
  const total = route?.meters ?? 0;
  const rate = session?.rate ?? 30;
  const playing = !!session && !session.paused && session.meters < total;
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const elapsed = Math.min(500, now - last);
      last = now;
      if (document.hidden) return;
      setSession((s) =>
        s && !s.paused
          ? { ...s, meters: Math.min(total, s.meters + (elapsed * speed * rate) / 3600) }
          : s,
      );
    }, 200);
    return () => clearInterval(timer);
  }, [playing, total, speed, rate]);
  const sample = useMemo(() => track?.(session?.meters ?? 0), [track, session?.meters]);
  return {
    start: () => setSession({ meters: 0, paused: false, rate: 30, start: Date.now() }),
    stop: () => setSession(null),
    frame:
      session && sample
        ? {
            ...sample,
            rate,
            playing,
            total,
            finished: session.meters >= total,
            now: session.start + (session.meters * 3600) / speed,
            toggle: () =>
              setSession((s) =>
                s && s.meters >= total
                  ? { ...s, meters: 0, paused: false }
                  : s && { ...s, paused: !s.paused },
              ),
            seek: (meters: number) =>
              setSession((s) => s && { ...s, meters: Math.min(total, Math.max(0, meters)) }),
            setRate: (rate: number) => setSession((s) => s && { ...s, rate }),
          }
        : null,
  };
}
