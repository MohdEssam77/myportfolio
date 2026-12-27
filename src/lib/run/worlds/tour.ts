// A visit to a world, told by scrolling: where between which stops we are, and
// which words are on screen. Works before the 3D has arrived, and without it.
import type { Pin, Route } from "../route";
import { EDGE, TIMING, type WorldName } from "./timing";
import type { World } from "./types";

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => t * t * (3 - 2 * t);
const ramp = (t: number, a: number, b: number) => smooth(clamp01((t - a) / (b - a)));

export const createTour = (section: HTMLElement) => {
  const name = section.dataset.pin as WorldName;
  const time = TIMING[name];
  const cards = [...section.querySelectorAll<HTMLElement>("[data-card]")].map((el) => ({
    el,
    inner: el.firstElementChild as HTMLElement,
    extra: 0,
    shown: -1,
  }));
  const n = cards.length;
  let pin: Pin | undefined;
  let H = 1;
  let enter = 0;
  let leave = 0;
  let first = 0;

  const measure = (route: Route) => {
    pin = route.pins.find((p) => p.name === name);
    if (!pin) return;
    H = route.H;
    enter = pin.from + EDGE * H;
    leave = pin.to - EDGE * H;
    first = enter + (time.into + time.hold) * H;
    // Words that don't fit move past while you are there.
    cards.forEach((c) => {
      c.extra = Math.max(0, c.inner.offsetHeight - c.el.clientHeight);
      c.el.toggleAttribute("data-long", c.extra > 0);
      c.shown = -1;
    });
  };

  /** Position in stops; whole numbers are stops, below 0 is the way in. */
  const raw = (s: number) => (s - first) / (time.step * H);

  const phase = (s: number) => {
    const v = raw(s);
    const last = n - 1;
    const into = clamp01((s - enter) / (time.into * H));
    const out = clamp01((s - (leave - time.out * H)) / (time.out * H));
    const i = Math.max(0, Math.min(last, Math.floor(v)));
    const f = clamp01(v - i);
    const moving = v > 0 && v < last;
    const hop = (t: number) => clamp01((t - time.roll[0]) / (time.roll[1] - time.roll[0]));
    return {
      /** 0 the page, 1 inside. */
      k: into < 1 ? into : 1 - out,
      leaving: out > 0,
      /** The camera's position, eased around every stop. */
      u: into < 1 ? smooth(into) - 1 : out > 0 ? last + smooth(out) : moving ? i + 0.2 * f + 0.8 * ramp(f, time.roll[0] - 0.08, time.roll[1] + 0.06) : i,
      /** The ball's: it stands still at every stop. */
      leg: into < 1 ? into - 1 : out > 0 ? last + out : moving ? i + hop(f) : i,
      words: Math.max(0, 1 - ramp(Math.abs(v - Math.max(0, Math.min(last, Math.round(v)))), ...time.words)),
    };
  };

  /** Shows the words that belong to this position. */
  const show = (s: number) => {
    const v = raw(s);
    cards.forEach((c, i) => {
      const d = v - i;
      const shown = 1 - ramp(Math.abs(d), ...time.words);
      const key = shown <= 0 ? 0 : shown + d;
      if (key === c.shown) return;
      c.shown = key;
      c.el.style.opacity = `${shown}`;
      c.el.toggleAttribute("data-on", shown > 0.5);
      c.inner.style.transform = shown > 0 ? `translateY(${(-c.extra * ramp(d, 0.02, time.words[0]) - Math.sign(d) * (1 - shown) * 44).toFixed(1)}px)` : "";
    });
  };

  // Tabbing to a link of another stop takes you there.
  section.addEventListener("focusin", (e) => {
    const i = cards.findIndex((c) => c.el.contains(e.target as Node));
    if (i < 0 || cards[i].el.hasAttribute("data-on")) return;
    scrollTo({ top: first + i * time.step * H, behavior: "instant" });
  });

  const reset = () => {
    cards.forEach(({ el, inner }) => {
      el.style.opacity = inner.style.transform = "";
      el.removeAttribute("data-on");
    });
  };

  return {
    name,
    world: null as World | null,
    measure,
    phase,
    show,
    reset,
    inside: (s: number) => !!pin && s >= enter && s <= leave,
    /** Scroll positions of the way in and the way out. */
    ends: () => ({ enter, leave, out: leave - time.out * H }),
  };
};
export type Tour = ReturnType<typeof createTour>;
