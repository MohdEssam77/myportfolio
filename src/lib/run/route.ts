// The run: where the ball is for every scroll position. Sections lay it out
// themselves with <i data-ball> markers, so new content extends the route.
//   data-r    ball size at this point (1 = normal), data-r-tall on phones
//   data-hop  bounce height on the way to the next marker (in ball sizes)
//   data-at   inside a pinned section: screens scrolled since it was pinned
// A marker with "display: none" is skipped, so phones can have their own route.

export interface Stop {
  el: HTMLElement;
  /** Scroll position at which the ball is here. */
  s: number;
  /** Place on the screen at that moment. */
  x: number;
  y: number;
  r: number;
  hop: number;
}

export interface Pin {
  name: string;
  ground: HTMLElement;
  /** Scroll range in which the section stands still. */
  from: number;
  to: number;
}

export interface Point {
  x: number;
  y: number;
  z: number;
  r: number;
}

export interface Route {
  W: number;
  H: number;
  stops: Stop[];
  pins: Pin[];
  at(s: number): Point;
  /** Scrolled distance during which the grass really moved. */
  ground(s: number): number;
}

/** Ball radius in CSS pixels. */
export const ballRadius = (W: number, H: number) =>
  Math.max(32, Math.min(Math.max(W * 0.055, Math.min(W * 0.1, 44)), H * 0.098, 96));

export const measureRoute = (): Route => {
  const root = document.documentElement;
  root.classList.add("measuring");
  const W = root.clientWidth;
  const scroll = window.scrollY;
  const pinEls = [...document.querySelectorAll<HTMLElement>("[data-pin]")];
  const H = pinEls[0]?.querySelector<HTMLElement>("[data-pin-inner]")?.offsetHeight || window.innerHeight;
  const base = ballRadius(W, H);

  const pins: Pin[] = pinEls.map((el) => {
    const rect = el.getBoundingClientRect();
    const from = rect.top + scroll;
    return {
      name: el.dataset.pin!,
      ground: el.querySelector<HTMLElement>("[data-ground]")!,
      from,
      to: from + Math.max(0, rect.height - H),
    };
  });

  const markers = [...document.querySelectorAll<HTMLElement>("[data-ball]")];
  const tall = W / H < 0.8;
  const stops = markers.filter((el) => el.getClientRects().length).map((el): Stop => {
    const rect = el.getBoundingClientRect();
    const pinEl = el.closest<HTMLElement>("[data-pin]");
    const r = base * Number((tall && el.dataset.rTall) || el.dataset.r || 1);
    const hop = Number(el.dataset.hop ?? 0);
    if (pinEl) {
      const inner = pinEl.querySelector("[data-pin-inner]")!.getBoundingClientRect();
      const pin = pins[pinEls.indexOf(pinEl)];
      return { el, s: pin.from + Number(el.dataset.at ?? 0) * H, x: rect.left, y: rect.top - inner.top, r, hop };
    }
    const y = H * 0.5;
    return { el, s: rect.top + scroll - y, x: rect.left, y, r, hop };
  });
  root.classList.remove("measuring");
  stops.sort((a, b) => a.s - b.s);
  for (let i = 1; i < stops.length; i++) stops[i].s = Math.max(stops[i].s, stops[i - 1].s + 1);

  // Monotone cubic: smooth curves that never swing past a marker.
  const slopes = (key: "x" | "y") =>
    stops.map((_, i) => {
      if (i === 0 || i === stops.length - 1) return 0;
      const [a, b, c] = [stops[i - 1], stops[i], stops[i + 1]];
      const d1 = (b[key] - a[key]) / (b.s - a.s);
      const d2 = (c[key] - b[key]) / (c.s - b.s);
      return d1 * d2 <= 0 ? 0 : (2 * d1 * d2) / (d1 + d2);
    });
  const mx = slopes("x");
  const my = slopes("y");

  const at = (s: number): Point => {
    const first = stops[0];
    const last = stops[stops.length - 1];
    if (s <= first.s) return { x: first.x, y: first.y, z: first.r, r: first.r };
    if (s >= last.s) return { x: last.x, y: last.y, z: last.r, r: last.r };
    let i = stops.length - 2;
    while (stops[i].s > s) i--;
    const [a, b] = [stops[i], stops[i + 1]];
    const span = b.s - a.s;
    const t = (s - a.s) / span;
    const [t2, t3] = [t * t, t * t * t];
    const curve = (p: number, q: number, m: number, n: number) =>
      (2 * t3 - 3 * t2 + 1) * p + (t3 - 2 * t2 + t) * span * m + (3 * t2 - 2 * t3) * q + (t3 - t2) * span * n;
    const r = a.r + (b.r - a.r) * (3 * t2 - 2 * t3);
    // Bounces are real parabolas, two per stretch when it is a long one.
    const hop = a.hop * 4 * t * (1 - t) * r * Math.min(3.4, span / (H * 0.17));
    return { x: curve(a.x, b.x, mx[i], mx[i + 1]), y: curve(a.y, b.y, my[i], my[i + 1]), z: r + hop, r };
  };

  const ground = (s: number) =>
    pins.reduce((y, p) => y - Math.max(0, Math.min(s, p.to) - p.from), s);

  return { W, H, stops, pins, at, ground };
};
