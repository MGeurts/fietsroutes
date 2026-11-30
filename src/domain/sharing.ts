export const publicAppUrl = "https://fietsroutes.kreaweb.be/";
export interface SharedRouteInput {
  stops: string[];
  name: string;
}

/** Decode our QR links as data; never navigate to or fetch an arbitrary QR URL. */
export function parseRouteShareUrl(value: string): SharedRouteInput {
  const invalid = () => new Error("Deze QR-code bevat geen geldige Fietsroutes-route.");
  if (value.length > 16000) throw invalid();
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw invalid();
  }
  const base = new URL(publicAppUrl);
  if (
    url.origin !== base.origin ||
    url.pathname !== "/" ||
    url.search ||
    url.username ||
    url.password
  )
    throw invalid();
  const parameters = new URLSearchParams(url.hash.slice(1));
  const stops = parameters.get("route")?.split(",") ?? [];
  if (
    parameters.getAll("route").length !== 1 ||
    stops.length < 2 ||
    stops.length > 200 ||
    !stops.every((id) => junctionIdPattern.test(id))
  )
    throw invalid();
  return { stops, name: parameters.get("name")?.trim().slice(0, 120) || "Geïmporteerde route" };
}
export function routeShareUrl(stops: string[], name = ""): string {
  if (stops.length < 2 || stops.length > 200 || !stops.every((id) => junctionIdPattern.test(id)))
    throw Error("Kies eerst een geldige route met begin- en eindpunt.");
  const url = new URL(publicAppUrl);
  // Commas need not be escaped in the fragment; keeping them short improves QR readability.
  url.hash =
    "route=" +
    stops.join(",") +
    (name.trim() ? "&name=" + encodeURIComponent(name.trim().slice(0, 120)) : "");
  return url.toString();
}
import { junctionIdPattern } from "./network";
