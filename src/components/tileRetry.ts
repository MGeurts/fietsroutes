import type L from "leaflet";

// Leaflet keeps failed tiles until they leave the viewport. Retry transient
// failures without reloading tiles that have already arrived successfully.
export function retryFailedTiles(layer: L.TileLayer) {
  const attempts = new WeakMap<HTMLElement, number>();
  const pending = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
  const cancel = ({ tile }: L.TileEvent) => {
    clearTimeout(pending.get(tile));
    pending.delete(tile);
  };
  const retry = ({ tile }: L.TileErrorEvent) => {
    const count = attempts.get(tile) ?? 0;
    if (count >= 3 || pending.has(tile)) return;
    attempts.set(tile, count + 1);
    const image = tile as HTMLImageElement;
    const url = new URL(image.src);
    pending.set(
      tile,
      setTimeout(
        () => {
          pending.delete(tile);
          url.searchParams.set("tileRetry", String(count + 1));
          image.src = url.href;
        },
        750 * 2 ** count,
      ),
    );
  };
  layer.on("tileerror", retry);
  layer.on("tileunload", cancel);
  layer.on("tileabort", cancel);
  layer.on("tileload", cancel);
  return () => {
    layer.off("tileerror", retry);
    layer.off("tileunload", cancel);
    layer.off("tileabort", cancel);
    layer.off("tileload", cancel);
    for (const timer of pending.values()) clearTimeout(timer);
    pending.clear();
  };
}
