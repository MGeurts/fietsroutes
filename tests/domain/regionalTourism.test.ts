import { afterEach, expect, it, vi } from "vitest";
import { loadRegionalTourism, tourismRegions } from "../../src/domain/regionalTourism";
import type { TourismSnapshot } from "../../src/domain/tourism";

const snapshot: TourismSnapshot = {
  version: 1,
  fetchedAt: "2026-11-30",
  places: [{ id: "node/1", position: [5, 51], name: "Café", kind: "Café", category: "food" }],
};
const ok = (data: unknown = snapshot) => ({ ok: true, json: async () => data }) as Response;
afterEach(() => vi.useRealTimers());
it.each([0, 1])(
  "toont de beschikbare bron bij uitval van regio %i en haalt bij opnieuw laden alleen de ontbrekende op",
  async (failed) => {
    const cache = new Map<string, TourismSnapshot>();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(async (path) =>
        String(path) === tourismRegions[failed].path ? ({ ok: false } as Response) : ok(),
      );
    const result = await loadRegionalTourism(cache, new AbortController().signal, fetcher);
    expect(result.data?.places).toHaveLength(1);
    expect(result.missing).toEqual([tourismRegions[failed].name]);
    expect(cache.size).toBe(1);
    fetcher.mockResolvedValue(ok());
    const retry = await loadRegionalTourism(cache, new AbortController().signal, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(retry.missing).toEqual([]);
    expect(retry.data?.places).toHaveLength(1);
    expect(cache.size).toBe(2);
  },
);
it("behandelt beschadigde JSON en een ongeldige brondatum als regionale uitval", async () => {
  const cache = new Map<string, TourismSnapshot>();
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(ok({ ...snapshot, fetchedAt: "invalid" }))
    .mockResolvedValueOnce(ok());
  const result = await loadRegionalTourism(cache, new AbortController().signal, fetcher);
  expect(result.missing).toEqual(["Vlaanderen"]);
  expect(result.data?.places).toHaveLength(1);
  expect(cache.size).toBe(1);
});
it("geeft volledige uitval terug zonder een lege snapshot te cachen", async () => {
  const cache = new Map<string, TourismSnapshot>();
  const result = await loadRegionalTourism(
    cache,
    new AbortController().signal,
    vi.fn<typeof fetch>().mockRejectedValue(Error("offline")),
  );
  expect(result.data).toBeNull();
  expect(result.missing).toHaveLength(2);
  expect(cache.size).toBe(0);
});
it("cachet geen late resultaten na annuleren", async () => {
  const cache = new Map<string, TourismSnapshot>(),
    controller = new AbortController();
  let resolve!: (value: Response) => void;
  const fetcher = vi.fn<typeof fetch>().mockImplementation(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  // Each source gets the same intentionally abort-ignorant response promise.
  const pendingResponse = new Promise<Response>((r) => {
    resolve = r;
  });
  fetcher.mockReturnValue(pendingResponse);
  const task = loadRegionalTourism(cache, controller.signal, fetcher);
  controller.abort();
  resolve(ok());
  await expect(task).rejects.toMatchObject({ name: "AbortError" });
  expect(cache.size).toBe(0);
});
it("begrensd wachten op een onbereikbare regio laat de andere regio beschikbaar", async () => {
  vi.useFakeTimers();
  const cache = new Map<string, TourismSnapshot>();
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async (path, options) => {
    if (String(path) === tourismRegions[0].path) return ok();
    return new Promise((_resolve, reject) =>
      options?.signal?.addEventListener("abort", () =>
        reject(new DOMException("timeout", "AbortError")),
      ),
    );
  });
  const task = loadRegionalTourism(cache, new AbortController().signal, fetcher, 100);
  await vi.advanceTimersByTimeAsync(100);
  const result = await task;
  expect(result.missing).toEqual(["Nederlands Limburg"]);
  expect(result.data?.places).toHaveLength(1);
});
