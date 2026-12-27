// The painted letters are loose: the ball shoves them aside and they spring
// back. Only words near the ball are touched.

interface Letter {
  el: HTMLElement;
  /** Rest position, relative to the word's top left corner. */
  cx: number;
  cy: number;
  w: number;
  h: number;
  x: number;
  y: number;
  a: number;
  vx: number;
  vy: number;
  va: number;
}

interface Word {
  el: HTMLElement;
  letters: Letter[];
  /** Page position, or screen position inside a pinned section. */
  left: number;
  top: number;
  height: number;
  pinned: { from: number; to: number } | null;
  moving: boolean;
}

export const createLetters = () => {
  let words: Word[] = [];

  const reset = () => words.forEach((w) => w.letters.forEach((l) => (l.el.style.transform = "")));

  const measure = (pins: { ground: HTMLElement; from: number; to: number }[]) => {
    reset();
    document.documentElement.classList.add("measuring");
    words = [...document.querySelectorAll<HTMLElement>("[data-painted]")].map((el) => {
      const box = el.getBoundingClientRect();
      const pin = pins.find((p) => p.ground.contains(el)) ?? null;
      const inner = pin?.ground.getBoundingClientRect();
      const letters = [...el.querySelectorAll<HTMLElement>(".letter")].map((l): Letter => {
        const r = l.getBoundingClientRect();
        return {
          el: l,
          cx: r.left + r.width / 2 - box.left,
          cy: r.top + r.height / 2 - box.top,
          w: r.width,
          h: r.height,
          x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0,
        };
      });
      return {
        el,
        letters,
        left: box.left,
        top: inner ? box.top - inner.top : box.top + window.scrollY,
        height: box.height,
        pinned: pin && { from: pin.from, to: pin.to },
        moving: false,
      };
    });
    document.documentElement.classList.remove("measuring");
  };

  const topOf = (w: Word, scroll: number) =>
    w.pinned
      ? w.top + Math.max(0, w.pinned.from - scroll) - Math.max(0, scroll - w.pinned.to)
      : w.top - scroll;

  /** A bounce: everything around (x, y) jumps outwards. */
  const kick = (x: number, y: number, reach: number, power: number, scroll: number) => {
    for (const w of words) {
      const top = topOf(w, scroll);
      if (top > y + reach || top + w.height < y - reach) continue;
      for (const l of w.letters) {
        const dx = w.left + l.cx - x;
        const dy = top + l.cy - y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > reach) continue;
        const f = (1 - d / reach) * power;
        l.vx += (dx / d) * f;
        l.vy += (dy / d) * f;
        l.va += (dx / d) * f * 0.03;
        w.moving = true;
      }
    }
  };

  /** Returns true while anything is still moving. */
  const update = (x: number, y: number, r: number, lifted: number, scroll: number, dt: number) => {
    let busy = false;
    const reach = Math.max(0, r * (1 - lifted / (r * 1.6)));
    for (const w of words) {
      const top = topOf(w, scroll);
      const near = reach > 0 && top < y + r && top + w.height > y - r;
      if (!near && !w.moving) continue;
      let moving = false;
      for (const l of w.letters) {
        const dx = w.left + l.cx - x;
        const dy = top + l.cy - y;
        const nx = dx / (l.w / 2 + reach);
        const ny = dy / (l.h / 2 + reach);
        const n = Math.max(Math.abs(nx), Math.abs(ny));
        const f = near && n < 1 ? 1 - n : 0;
        const side = dx < 0 ? -1 : 1;
        const gx = side * f * r * 1.15;
        const gy = ny * f * r * 0.7;
        const ga = f * side * ny * -14;
        l.vx += ((gx - l.x) * 190 - l.vx * 13) * dt;
        l.vy += ((gy - l.y) * 190 - l.vy * 13) * dt;
        l.va += ((ga - l.a) * 170 - l.va * 11) * dt;
        l.x += l.vx * dt;
        l.y += l.vy * dt;
        l.a += l.va * dt;
        const still = Math.abs(l.vx) + Math.abs(l.vy) + Math.abs(l.va) < 1.5 && Math.abs(gx - l.x) + Math.abs(gy - l.y) < 0.3;
        if (!still) moving = true;
        const rest = still && !f;
        const next = rest ? "" : `translate(${l.x.toFixed(2)}px,${l.y.toFixed(2)}px) rotate(${l.a.toFixed(2)}deg)`;
        if (l.el.style.transform !== next) l.el.style.transform = next;
      }
      w.moving = moving;
      busy ||= moving;
    }
    return busy;
  };

  return { measure, kick, update, reset };
};
