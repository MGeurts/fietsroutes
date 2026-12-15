import { edgeIndex } from "../domain/spatialIndex";
import { useMemo } from "react";
import { planRoute, type Network, type Position } from "../domain/network";
import { withPauses } from "../domain/pauseStops";
import type { SavedRoute } from "../domain/storage";

export function LibraryRoutePreview({
  route,
  network,
}: {
  route: SavedRoute;
  network: Network | null;
}) {
  const preview = useMemo(() => {
    if (!network) return null;
    try {
      const planned = planRoute(withPauses(network, route.pauses ?? []), route.stops);
      const points = planned.steps.flatMap((step) => step.coordinates);
      if (!points.length) return null;
      let west = Infinity,
        east = -Infinity,
        south = Infinity,
        north = -Infinity;
      for (const [lon, lat] of points) {
        west = Math.min(west, lon);
        east = Math.max(east, lon);
        south = Math.min(south, lat);
        north = Math.max(north, lat);
      }
      const latitudeScale = Math.cos((((south + north) / 2) * Math.PI) / 180);
      const scale = Math.min(
        256 / Math.max((east - west) * latitudeScale, 0.00001),
        96 / Math.max(north - south, 0.00001),
      );
      const project = ([lon, lat]: Position) => [
        140 + (lon - (west + east) / 2) * latitudeScale * scale,
        60 - (lat - (south + north) / 2) * scale,
      ];
      const path = (line: Position[]) =>
        line
          .map(
            (point, i) =>
              `${i ? "L" : "M"}${project(point)
                .map((v) => v.toFixed(1))
                .join(",")}`,
          )
          .join(" ");
      const context = edgeIndex(network.data.edges)
        .query({ west, east, south, north })
        .filter((edge) =>
          edge.coordinates.some(
            ([lon, lat]) => lon >= west && lon <= east && lat >= south && lat <= north,
          ),
        )
        .slice(0, 400)
        .map((edge) => path(edge.coordinates))
        .join(" ");
      const minutes = Math.round((planned.meters / 1000 / (route.speed ?? 20)) * 60);
      return {
        meters: planned.meters,
        minutes,
        path: path(points),
        context,
        start: project(points[0]),
        end: project(points.at(-1)!),
      };
    } catch {
      return null;
    }
  }, [network, route]);

  if (!preview)
    return (
      <span className="library-preview-unavailable">
        {network ? "Routegegevens niet beschikbaar" : "Routegegevens laden…"}
      </span>
    );
  const hours = Math.floor(preview.minutes / 60);
  const minutes = preview.minutes % 60;
  return (
    <span className="library-preview">
      <span className="library-route-stats">
        {(preview.meters / 1000).toLocaleString("nl-BE", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })}{" "}
        km
        <span title="Geschatte fietstijd op basis van het bewaarde fietsprofiel, zonder pauzetijd">
          ± {hours ? `${hours} u${minutes ? ` ${minutes} min` : ""}` : `${minutes} min`} fietsen
        </span>
      </span>
      <svg
        className="library-route-map"
        viewBox="0 0 280 120"
        role="img"
        aria-label={`Kaartvoorvertoning van ${route.name}. Groen: start, rood: einde.`}
      >
        <path d={preview.context} fill="none" stroke="#d5e0d4" strokeWidth="1.5" />
        <path
          d={preview.path}
          fill="none"
          stroke="#2867b2"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle
          cx={preview.start[0]}
          cy={preview.start[1]}
          r="5"
          fill="#176b47"
          stroke="white"
          strokeWidth="2"
        />
        <circle
          cx={preview.end[0]}
          cy={preview.end[1]}
          r="3"
          fill="#b94a48"
          stroke="white"
          strokeWidth="1"
        />
      </svg>
    </span>
  );
}
