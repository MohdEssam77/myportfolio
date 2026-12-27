// The line the ball leaves on the grass, cut into short pieces so only the one
// being painted is redrawn.
import type { Route } from "./route";

const PIECE = 900;
const NS = "http://www.w3.org/2000/svg";

export const createTrail = (field: HTMLElement) => {
  const layer = document.createElement("div");
  layer.className = "trail";
  layer.setAttribute("aria-hidden", "true");
  field.prepend(layer);

  let pieces: { path: SVGPathElement; from: number; to: number; shown: number }[] = [];
  let lengths: Float32Array = new Float32Array(0);
  let start = 0;
  let step = 1;
  let pinEnd = 0;
  let finishAt = Infinity;
  let fade = 1;
  let opacity = 1;

  const measure = (route: Route) => {
    layer.replaceChildren();
    pieces = [];
    const kickoff = route.pins.find((p) => p.name === "kickoff");
    const finish = route.pins.find((p) => p.name === "finish");
    pinEnd = kickoff?.to ?? 0;
    start = pinEnd;
    finishAt = finish?.from ?? Infinity;
    fade = route.H * 0.3;
    const end = finish?.from ?? route.stops[route.stops.length - 1].s;
    const count = Math.max(2, Math.ceil((end - start) / 14));
    step = (end - start) / count;
    const pts = Array.from({ length: count + 1 }, (_, i) => {
      const s = start + i * step;
      const p = route.at(s);
      return [p.x, p.y + s] as const;
    });
    lengths = new Float32Array(pts.length);
    for (let i = 1; i < pts.length; i++)
      lengths[i] = lengths[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);

    // A ball in the air leaves no line, and neither does one in another world.
    const airborne = (k: number) => {
      const at = start + (k + 0.5) * step;
      if (route.pins.some((p) => at > p.from && at < p.to)) return true;
      return (route.stops.findLast((p) => p.s <= at)?.hop ?? 0) > 0;
    };
    for (let i = 0; i < pts.length - 1; ) {
      let j = i + 1;
      if (airborne(i)) {
        i++;
        continue;
      }
      while (j < pts.length - 1 && lengths[j] - lengths[i] < PIECE && !airborne(j)) j++;
      const part = pts.slice(i, j + 1);
      const xs = part.map((p) => p[0]);
      const ys = part.map((p) => p[1]);
      const pad = 4;
      const [x0, y0] = [Math.min(...xs) - pad, Math.min(...ys) - pad];
      const svg = document.createElementNS(NS, "svg");
      const w = Math.max(...xs) - x0 + pad;
      const h = Math.max(...ys) - y0 + pad;
      svg.setAttribute("width", `${w}`);
      svg.setAttribute("height", `${h}`);
      svg.style.left = `${x0}px`;
      svg.style.top = `${y0}px`;
      const path = document.createElementNS(NS, "path");
      path.setAttribute("d", `M${part.map(([x, y]) => `${(x - x0).toFixed(1)} ${(y - y0).toFixed(1)}`).join("L")}`);
      const length = lengths[j] - lengths[i];
      path.setAttribute("stroke-dasharray", `${length + 1} ${length + 1}`);
      path.setAttribute("stroke-dashoffset", `${length + 1}`);
      svg.append(path);
      layer.append(svg);
      pieces.push({ path, from: lengths[i], to: lengths[j], shown: 0 });
      i = j;
    }
  };

  const update = (s: number, scroll: number) => {
    // The last scene is only the pitch: the line is gone by then.
    const left = Math.max(0, Math.min(1, (finishAt - scroll) / fade));
    if (left !== opacity) layer.style.opacity = `${(opacity = left)}`;
    const at = Math.max(0, Math.min(lengths.length - 1, (s - start) / step));
    const i = Math.floor(at);
    const next = lengths[Math.min(i + 1, lengths.length - 1)];
    const done = lengths[i] + (next - lengths[i]) * (at - i);
    for (const p of pieces) {
      const shown = Math.max(0, Math.min(p.to - p.from, done - p.from));
      if (shown === p.shown) continue;
      p.shown = shown;
      p.path.setAttribute("stroke-dashoffset", `${p.to - p.from + 1 - (shown ? shown + 1 : 0)}`);
    }
  };

  return { measure, update, remove: () => layer.remove() };
};
