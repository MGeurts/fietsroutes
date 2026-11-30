import { combineTourismSnapshots, parseTourismSnapshot, type TourismSnapshot } from "./tourism";

export const tourismRegions = [
  { name: "Vlaanderen", path: "/data/toerisme-be-vlaanderen.json" },
  { name: "Nederlands Limburg", path: "/data/toerisme-nl-limburg.json" },
] as const;

/** Cache successful sources separately; a retry fetches only missing sources. */
export async function loadRegionalTourism(
  cache: Map<string, TourismSnapshot>,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
  timeoutMs = 15000,
) {
  const results = await Promise.allSettled(
    tourismRegions.map(async (region) => {
      const cached = cache.get(region.path);
      if (cached) return cached;
      const controller = new AbortController();
      const abort = () => controller.abort();
      signal.addEventListener("abort", abort, { once: true });
      if (signal.aborted) abort();
      const timeout = setTimeout(abort, timeoutMs);
      try {
        const response = await fetcher(region.path, { signal: controller.signal });
        if (!response.ok) throw Error("Toerismegegevens niet beschikbaar.");
        const snapshot = parseTourismSnapshot(await response.json());
        combineTourismSnapshots([snapshot]); // Validate the source date before caching.
        return snapshot;
      } finally {
        clearTimeout(timeout);
        signal.removeEventListener("abort", abort);
      }
    }),
  );
  if (signal.aborted) throw new DOMException("Laden geannuleerd.", "AbortError");
  const available: TourismSnapshot[] = [],
    missing: string[] = [];
  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      cache.set(tourismRegions[index].path, result.value);
      available.push(result.value);
    } else missing.push(tourismRegions[index].name);
  });
  return { data: available.length ? combineTourismSnapshots(available) : null, missing };
}
