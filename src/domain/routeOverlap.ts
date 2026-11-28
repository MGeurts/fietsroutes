import { distance, type PlannedRoute, type Position } from "./network";

// Compare travelled geometry rather than edge IDs: separate surveys or
// directional relations can describe the same road using different IDs.
export function hasRetracedSections(route: PlannedRoute): boolean {
  const origin = route.steps[0]?.coordinates[0];
  if (!origin) return false;
  const scale = Math.cos((origin[1] * Math.PI) / 180);
  const project = (p: Position) => [
    (p[0] - origin[0]) * 111000 * scale,
    (p[1] - origin[1]) * 111000,
  ];
  type Sample = { x: number; y: number; dx: number; dy: number; at: number };
  const cells = new Map<string, Sample[]>();
  let travelled = 0,
    nextSample = 10,
    retraced = 0;
  for (const step of route.steps)
    for (let i = 1; i < step.coordinates.length; i++) {
      const a = step.coordinates[i - 1],
        b = step.coordinates[i],
        length = distance(a, b);
      if (!length) continue;
      const [ax, ay] = project(a),
        [bx, by] = project(b),
        norm = Math.hypot(bx - ax, by - ay);
      if (!norm) continue;
      const dx = (bx - ax) / norm,
        dy = (by - ay) / norm;
      while (nextSample <= travelled + length) {
        const fraction = (nextSample - travelled) / length;
        const x = ax + fraction * (bx - ax),
          y = ay + fraction * (by - ay);
        const cx = Math.floor(x / 15),
          cy = Math.floor(y / 15);
        let reverse = false;
        for (let gx = cx - 1; gx <= cx + 1; gx++)
          for (let gy = cy - 1; gy <= cy + 1; gy++) {
            for (const previous of cells.get(`${gx}:${gy}`) ?? []) {
              if (
                nextSample - previous.at > 75 &&
                dx * previous.dx + dy * previous.dy < -0.85 &&
                Math.hypot(x - previous.x, y - previous.y) <= 12
              )
                reverse = true;
            }
          }
        retraced = reverse ? retraced + 10 : 0;
        if (retraced >= 120) return true;
        const key = `${cx}:${cy}`,
          bucket = cells.get(key) ?? [];
        bucket.push({ x, y, dx, dy, at: nextSample });
        cells.set(key, bucket);
        nextSample += 10;
      }
      travelled += length;
    }
  return false;
}
