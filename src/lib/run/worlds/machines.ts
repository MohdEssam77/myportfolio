// The machines of the marble run, one per project: each does to the ball what
// the project does. The name of a machine is the `scene` of a project in
// src/config/index.ts. Without one, the project's picture goes up on a board.
import {
  CircleGeometry, CylinderGeometry, Group, MeshPhysicalMaterial, PlaneGeometry, RepeatWrapping, Shape,
  SRGBColorSpace, Texture, Vector3, type Material, type Mesh, type Object3D,
} from "three";
import {
  arc, box, clamp01, cyl, extrude, group, lathe, letters, mix, orb, outline, palm, pill, put, ramp, random, ring, robot,
  slab, spring, tree, tube, type Kit, type Three,
} from "./kit";
import type { On } from "./places";

export interface Machine {
  /** The colour of its world. */
  back: string;
  /** Dark words, for light worlds. */
  ink?: boolean;
  rail?: Material;
  /** How steeply the camera looks down, in degrees. */
  pitch?: number;
  /** The height it looks at. */
  look?: number;
  /** The way of the ball's centre; it comes in at x -13 and leaves at x 13. */
  into: Three[];
  seat: Three;
  out: Three[];
  /** No rail this far before and after the seat. */
  gap?: [number, number];
  run(t: number, open: number): void;
  /** The ball takes part: where it is while it stays. */
  ball?(t: number, at: Vector3): void;
}
export type Build = (k: Kit, on: On, img: HTMLImageElement | null) => Machine;

const B = 0.55; // the ball's radius

// ------------------------------------------------------------------ helpers
/** A loop the loop, starting and ending at the bottom. */
const loop = (x: number, y: number, r: number, z = 0): Three[] =>
  Array.from({ length: 11 }, (_, i): Three => {
    const a = (i / 10) * Math.PI * 2;
    return [x + Math.sin(a) * r + (i / 10 - 0.5) * 1.1, y + r - Math.cos(a) * r, z - (i / 10 - 0.5) * 1.5];
  });

/** A round bar along x whose height can be set for every x. */
const wavy = (p: Object3D, look: Material, length: number, r: number, at: Three) => {
  const shape = new CylinderGeometry(r, r, length, 18, 64, true).rotateZ(Math.PI / 2);
  const bar = put(p, shape, look, at);
  bar.frustumCulled = false;
  const pos = shape.attributes.position;
  const base = Float32Array.from(pos.array);
  const caps = [-1, 1].map((s) => ({ s, mesh: put(bar, orb(r, 18), look, [(s * length) / 2, 0, 0]) }));
  return (height: (x: number) => number) => {
    for (let i = 0; i < pos.count; i++) pos.setY(i, base[i * 3 + 1] + height(base[i * 3]));
    pos.needsUpdate = true;
    caps.forEach(({ s, mesh }) => (mesh.position.y = height((s * length) / 2)));
  };
};

/** A rounded rectangle around the middle. */
const card = (w: number, h: number, r: number) => {
  const s = new Shape();
  const [x, y] = [w / 2 - r, h / 2 - r];
  s.absarc(x, y, r, 0, Math.PI / 2);
  s.absarc(-x, y, r, Math.PI / 2, Math.PI);
  s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5);
  s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2);
  return s;
};

/** A speech bubble with a text; its tail points down to one side. */
const bubble = (k: Kit, p: Object3D, text: string, at: Three, tail: -1 | 1, back: Material = k.white, ink = "#0e1411") => {
  const g = group(p, at);
  const w = 0.95 + text.length * 0.24;
  put(g, extrude(card(w, 1.05, 0.38), 0.16, 0.04), back, [0, 0, -0.08]);
  put(g, extrude(outline([[0, 0], [0.62, 0], [0.12, -0.62]]), 0.14, 0.03), back, [tail > 0 ? w / 2 - 0.9 : -w / 2 + 0.9, -0.42, -0.09], [0, tail > 0 ? 0 : Math.PI, 0]);
  const look = (back as MeshPhysicalMaterial).color;
  put(g, new PlaneGeometry(w - 0.3, 0.72), k.print(Math.round((w - 0.3) * 150), 108, (c, W, H) => {
    c.fillStyle = `#${look.getHexString()}`;
    c.fillRect(0, 0, W, H);
    c.fillStyle = ink;
    letters(c, 66, 800);
    c.fillText(text, W / 2, H / 2 + 4);
  }), [0, 0, 0.126]).castShadow = false;
  return g;
};

/** A small print on a card, for labels. */
const tag = (k: Kit, p: Object3D, text: string, at: Three, h = 0.42, back = "#ffc93c", ink = "#0e1411") => {
  const w = h * (0.7 + text.length * 0.56);
  return put(p, new PlaneGeometry(w, h), k.print(Math.round(w * 220), Math.round(h * 220), (c, W, H) => {
    c.fillStyle = back;
    c.fillRect(0, 0, W, H);
    c.fillStyle = ink;
    letters(c, H * 0.72, 800);
    c.fillText(text, W / 2, H * 0.54);
  }), at);
};
const pop = (o: Object3D, s: number) => {
  o.visible = s > 0.002;
  o.scale.setScalar(Math.max(0.001, s));
};

// ------------------------------------------------------------------ Abdoh
/** Its own logo, awake. Every press on the talk button gets something done. */
const voice: Build = (k, on) => {
  const teal = k.mat("#0d9a74", { clearcoat: 0.8 });
  const mint = k.mat("#35e0b0", { clearcoat: 0.8, emissive: "#0a5a44" });
  const X = 0.7;
  const big = on(X, -1.5);
  const white = k.mat("#ffffff", { roughness: 0.22, clearcoat: 1 });
  const legs = tube([[-2.45, 0.5, 0], [-1.3, 3, 0], [-0.16, 5.45, 0], [0.16, 5.45, 0], [1.3, 3, 0], [2.45, 0.5, 0]], 0.5, 120, false, 24);
  put(big, legs, white);
  for (const s of [-1, 1]) put(big, orb(0.5), white, [s * 2.45, 0.5, 0]);
  const mouth = wavy(big, white, 2.5, 0.3, [0, 2.05, 0]);
  // Eyes that look at the ball, and blink.
  const eyes = [-1, 1].map((s) => {
    const e = group(big, [s * 0.84, 3.5, 0.42]);
    put(e, orb(0.45, 32), white, [0, 0, 0], [0, 0, 0], [1, 1.08, 0.5]);
    const pupil = put(e, orb(0.27, 26), k.black, [0, 0, 0.16], [0, 0, 0], [1, 1.08, 0.4]);
    put(pupil, orb(0.085, 14), k.light, [0.09, 0.11, 0.24]);
    return { e, pupil };
  });
  // The talk button.
  const stand = on(-2.5, 1.5);
  put(stand, lathe([[0, 0], [1.25, 0], [1.3, 0.06], [1.2, 0.5], [1.1, 0.56], [0, 0.56]]), k.black);
  const button = group(stand, [0, 0.5, 0]);
  put(button, lathe([[0, 0], [0.98, 0], [0.98, 0.3], [0.9, 0.4], [0, 0.42]]), mint);
  const icon = group(button, [0, 0.43, 0], [-Math.PI / 2, 0, 0]);
  put(icon, pill(0.16, 0.24), white, [0, 0.12, 0], [0, 0, 0], [1, 1, 0.4]);
  put(icon, tube([[-0.32, 0.1, 0], [-0.24, -0.16, 0], [0, -0.26, 0], [0.24, -0.16, 0], [0.32, 0.1, 0]], 0.045, 30), white);
  put(icon, slab(0.08, 0.22, 0.05), white, [0, -0.36, 0]);
  const waves = Array.from({ length: 4 }, () => {
    const m = put(stand, ring(1, 0.022, 80), k.light, [0, 0.3, 0], [Math.PI / 2, 0, 0]);
    m.castShadow = false;
    return m;
  });
  // What it looks after: a lamp, a timer and the music.
  const desk = on(4.75, -0.2, 0, 1.4);
  put(desk, cyl(0.5, 0.56, 0.12), k.black, [0, 0.06, 0]);
  put(desk, tube([[0, 0.1, 0], [0.42, 1.1, 0], [0.1, 2.3, 0], [-0.5, 2.6, 0]], 0.06, 40), k.black);
  const hood = group(desk, [-0.62, 2.55, 0], [0, 0, -0.5]);
  put(hood, lathe([[0, 0.34], [0.14, 0.34], [0.58, -0.18], [0.62, -0.18], [0.18, 0.4], [0, 0.42]], 36), white);
  const bulbs = ["#ffd257", "#ff5a6e", "#58a6ff"].map((c) => put(hood, orb(0.25, 20), k.glow(c, 1.7), [0, -0.12, 0]));
  const clock = on(-4.4, -1.1);
  const face = group(clock, [0, 1.15, 0]);
  put(face, cyl(0.98, 0.98, 0.42), k.yellow, [0, 0, 0], [Math.PI / 2, 0, 0]);
  put(face, cyl(0.8, 0.8, 0.44), white, [0, 0, 0.01], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 12; i++) put(face, slab(0.05, 0.13, 0.02), k.black, [Math.sin((i / 6) * Math.PI) * 0.66, Math.cos((i / 6) * Math.PI) * 0.66, 0.24], [0, 0, (-i / 6) * Math.PI]);
  const hand = group(face, [0, 0, 0.26]);
  put(hand, box(0.07, 0.58, 0.05, 0.02), k.red, [0, 0.26, 0]);
  put(face, orb(0.08, 14), k.black, [0, 0, 0.27]);
  for (const s of [-1, 1]) {
    put(face, orb(0.32, 24), k.yellow, [s * 0.62, 0.92, 0], [0, 0, -s * 0.6], [1, 0.7, 1]);
    put(face, pill(0.08, 0.3), k.black, [s * 0.55, -0.95, 0], [0, 0, s * 0.5]);
  }
  const speaker = on(3, 1.9);
  const case1 = group(speaker, [0, 0.78, 0], [0, -0.25, 0]);
  put(case1, box(1.15, 1.55, 0.95, 0.2), k.black);
  const cones = [[0.32, 0.36], [-0.44, 0.2]].map(([y, r]) => put(case1, lathe([[r * 1.12, 0], [r * 1.12, 0.1], [r, 0.12], [r * 0.4, 0.05], [0, 0.06]], 32), teal, [0, y - 0.06, 0.46], [Math.PI / 2, 0, 0]));
  const notes = Array.from({ length: 3 }, (_, i) => {
    const n = group(speaker);
    put(n, orb(0.17, 18), k.yellow, [0, 0, 0], [0, 0, 0.4], [1.2, 0.85, 0.8]);
    put(n, slab(0.05, 0.62, 0.05), k.yellow, [0.17, 0.32, 0]);
    put(n, slab(0.26, 0.12, 0.05), k.yellow, [0.27, 0.58, 0], [0, 0, -0.4]);
    return { n, i };
  });
  const talk = on(-2.9, 0.4);
  const say = [bubble(k, talk, "Hey Abdoh!", [0, 4.4, 0], -1), bubble(k, talk, "يا عبدوه", [0, 4.4, 0], -1)];
  const reply = bubble(k, on(3.6, -0.8), "On it.", [0, 5.6, 0], -1, k.black, "#ffffff");
  const BEAT = 2.4;
  const hits = (t: number) => ({ n: Math.max(0, Math.floor(t / BEAT)), f: (t / BEAT) % 1 });
  return {
    back: "#11a383", pitch: 13,
    into: [[-13, 2, 0], [-10, 2.3, 0], [-7.5, 3.6, 0.6], [-5, 3.4, 1.3]],
    seat: [-2.5, 0.93 + B, 1.5],
    out: [[-0.6, 1.3, 3], [2, 1.15, 3.9], [4.8, 1.15, 3], ...loop(8.4, 1.2, 1.9, 1.6), [11, 1.7, 0.4], [13, 2, 0]],
    gap: [1.7, 1.2],
    run(t) {
      const { n, f } = hits(t);
      const press = Math.exp(-f * 9);
      button.position.y = 0.5 - press * 0.2;
      waves.forEach((w, i) => {
        const a = f * 1.5 - i * 0.13;
        w.visible = a > 0 && a < 1;
        w.scale.setScalar(1 + Math.max(0, a) * 3.6);
        w.position.y = 0.06;
      });
      // It listens first, then answers.
      const loud = ramp(f, 0.36, 0.46) - ramp(f, 0.82, 0.95);
      mouth((x) => Math.sin(x * 2.5 - t * 9) * (0.2 + loud * 0.34 * Math.abs(Math.sin(t * 13))) * (1 - (x / 1.6) ** 2 * 0.4));
      big.position.y += Math.abs(Math.sin(t * 13)) * loud * 0.05 - big.position.y * 0.3;
      const blink = 1 - Math.exp(-(((t % 3.1) - 0.2) ** 2) * 260);
      eyes.forEach(({ e, pupil }) => {
        e.scale.set(1, Math.max(0.08, blink), 1);
        pupil.position.set(mix(-0.13, 0.1, loud), mix(-0.12, 0.02, loud), 0.16);
      });
      say.forEach((b, i) => pop(b, i === n % 2 ? spring(clamp01(f * 7)) * (1 - ramp(f, 0.4, 0.48)) : 0));
      pop(reply, spring(clamp01((f - 0.42) * 7)) * (1 - ramp(f, 0.86, 0.94)));
      const done = f > 0.45 ? n + 1 : n;
      bulbs.forEach((b, i) => (b.visible = i === Math.floor(done / 3) % 3));
      hood.rotation.z = -0.5 + (n % 3 === 0 ? loud * Math.sin(t * 9) * 0.12 : 0);
      hand.rotation.z = -t * 0.9;
      const ringing = n % 3 === 1 ? loud : 0;
      face.rotation.z = Math.sin(t * 42) * 0.12 * ringing;
      face.position.y = 1.15 + Math.abs(Math.sin(t * 21)) * 0.16 * ringing;
      const beat = Math.exp(-((t * 2.1) % 1) * 5);
      cones.forEach((c) => c.scale.setScalar(1 + beat * 0.14));
      case1.scale.set(1 + beat * 0.03, 1 - beat * 0.04, 1);
      notes.forEach(({ n: o, i: j }) => {
        const a = (t * 0.42 + j / 3) % 1;
        o.position.set(0.5 + Math.sin(a * 7 + j) * 0.35 + a * 0.5, 1.6 + a * 2.5, 0.3);
        o.rotation.z = Math.sin(a * 9) * 0.3;
        o.scale.setScalar(Math.max(0.001, Math.sin(a * Math.PI)));
      });
    },
    ball: (t, at) => {
      const { f } = hits(t);
      const press = Math.exp(-f * 9) * 0.2;
      at.y += f < 0.5 ? arc(f * 2) * 1.5 - press : arc((f - 0.5) * 2) * 0.35;
    },
  };
};

// ------------------------------------------------------------------ Codoh
/** Its braces, and a team that passes the job on: plan, review, build. */
const team: Build = (k, on) => {
  const gloss = (c: string, e: string) => k.mat(c, { roughness: 0.18, clearcoat: 1, emissive: e, emissiveIntensity: 0.85 });
  const [left, right, cyan] = [gloss("#7a66fa", "#3a28c8"), gloss("#3a6cf4", "#1238b8"), gloss("#35c8f5", "#0a86b8")];
  const back = on(0, -2.6);
  const mark = group(back, [0, 3.7, 0]);
  const braces = ([[1, left], [-1, right]] as const).map(([s, look]) => {
    const g = group(mark);
    // Half a brace: a quarter turn, straight down, a quarter turn to the tip.
    const half = Array.from({ length: 16 }, (_, i): Three => {
      const a = ((i % 8) / 7) * (Math.PI / 2);
      return i < 8 ? [-3.2 + 1 - Math.sin(a), 1.95 + Math.cos(a), 0] : [-3.2 - 0.85 * (1 - Math.cos(a)), 0.85 * (1 - Math.sin(a)), 0];
    });
    for (const v of [1, -1]) {
      const pts = half.map(([x, y]): Three => [s * x, v * y, 0]);
      put(g, tube(pts, 0.42, 90, false, 22), look);
      put(g, orb(0.42), look, pts[0]);
      if (v > 0) put(g, orb(0.42), look, pts[15]);
    }
    return g;
  });
  const wave = wavy(mark, cyan, 3.5, 0.44, [0, 0, 0]);
  const crew = ([["#e8794a", "dots", -2.75, "Plan"], ["#f4f1ea", "happy", 0, "Review"], ["#6d5cf5", "prompt", 2.75, "Build"]] as const).map(([c, f, x, step], i) => {
    const g = on(x, 0.7 + (i === 1 ? 0.5 : 0), -x * 0.09);
    put(g, lathe([[0, 0], [1.05, 0], [1.1, 0.05], [1.02, 0.86], [0.96, 0.9], [0, 0.9]], 48), k.mat("#1b2340", { clearcoat: 0.8 }));
    const r = robot(k, k.mat(c, { clearcoat: 0.9 }), f);
    r.g.position.y = 0.9;
    g.add(r.g);
    const label = tag(k, g, step, [0, 0.6, 1.08], 0.36, "#1b2340", "#ffffff");
    label.rotation.x = -0.1;
    // A tick for every finished step.
    const tick = group(g, [0.85, 3.66, 0.2]);
    put(tick, cyl(0.34, 0.34, 0.14, 32), k.glow("#2ee6a0", 0.8), [0, 0, 0], [Math.PI / 2, 0, 0]);
    put(tick, tube([[-0.15, 0, 0], [-0.04, -0.12, 0], [0.17, 0.13, 0]], 0.045, 20), k.light, [0, 0, 0.1]);
    return { ...r, x, z: 0.7 + (i === 1 ? 0.5 : 0), tick };
  });
  // Lines of code that write themselves on the floor in front.
  const screen = on(0, 4);
  const desk = group(screen, [0, 0.1, 0], [-1.2, 0, 0]);
  put(desk, box(7, 1.7, 0.2, 0.12), k.mat("#0a0f22", { clearcoat: 1 }), [0, 0.55, 0]);
  const colours = ["#7a66fa", "#2ee6a0", "#35c8f5", "#ff6b7d", "#f4f1ea"].map((c) => k.glow(c, 0.85));
  const rnd = random(5);
  const code = Array.from({ length: 4 }, (_, row) => {
    let x = -3.1 + (row % 3) * 0.35;
    return Array.from({ length: 5 }, () => {
      const w = 0.35 + rnd() * 0.95;
      const o = group(desk, [x, 1.05 - row * 0.33, 0.13]);
      put(o, box(w, 0.13, 0.05, 0.02), colours[Math.floor(rnd() * 5)], [w / 2, 0, 0]);
      const at = x + 3.2 + row * 7;
      x += w + 0.16;
      o.userData.wide = x < 3.3;
      return { o, at };
    });
  }).flat();
  const BEAT = 0.82;
  const top = 3.88 + B;
  return {
    back: "#10152e", rail: k.mat("#8f9bff", { metalness: 0.4, roughness: 0.25 }), pitch: 12,
    into: [[-13, 2, 0], [-10.4, 1.5, 0.4], [-8.2, 4.2, 0.8], [-6, 4.6, 1.2], [-4.4, 2.6, 1.6]],
    seat: [-1.35, 1.9, 2.2],
    out: [[1.2, 1.8, 2.4], [4.2, 2.6, 2.6], [6.4, 4.2, 1.8], [8, 2, 1.2], [9.6, 1.2, 0.8], [11.2, 2.4, 0.4], [13, 2, 0]],
    gap: [1.4, 5.9],
    run(t) {
      mark.position.y = 3.95 + Math.sin(t * 1.4) * 0.1;
      braces.forEach((b, i) => (b.position.x = (i ? 1 : -1) * (0.12 + 0.12 * Math.sin(t * 2.8))));
      wave((x) => Math.sin(x * 1.75 - t * 4) * 0.72);
      crew.forEach((r, i) => {
        const since = (t / BEAT - i + 6) % 3;
        const hit = Math.exp(-since * 6);
        r.head.position.y = 1.98 - hit * 0.26;
        r.head.rotation.set(-0.12 + hit * 0.3, Math.sin(t * 1.1 + i) * 0.16, 0);
        r.arms.forEach((a, j) => (a.rotation.x = -0.3 - 0.7 * Math.abs(Math.sin(t * 6 + i * 2 + j * 1.6)) * (since < 1 ? 1 : 0.25)));
        r.g.rotation.y = Math.sin(t * 0.9 + i * 2) * 0.12;
        pop(r.tick, t > BEAT * i ? spring(clamp01(since * 4)) * (1 - ramp(since, 1.7, 2)) : 0);
      });
      const line = (t * 5.2) % 34;
      code.forEach(({ o, at }) => {
        const s = o.userData.wide ? clamp01((line - at) * 1.4) : 0;
        o.visible = s > 0.01;
        o.scale.x = Math.max(0.01, s);
      });
    },
    ball(t, at) {
      const i = Math.floor(t / BEAT);
      const f = t / BEAT - i;
      const [a, b] = [crew[i % 3], crew[(i + 1) % 3]];
      at.set(mix(a.x, b.x, f), top + arc(f) * (i % 3 === 2 ? 2.3 : 1.35), mix(a.z, b.z, f) + 0.1);
    },
  };
};

// ------------------------------------------------------------------ MetalPulse
/** A live price board; the ball climbs the chart, bar by bar. */
const market: Build = (k, on) => {
  const gold = k.mat("#ffcf5a", { metalness: 1, roughness: 0.2, clearcoat: 0.4 });
  const board = on(0.2, -2.7);
  const frame = group(board, [0, 3.5, 0], [-0.05, 0, 0]);
  put(frame, box(9, 4.1, 0.4, 0.2), k.black);
  for (const s of [-1, 1]) put(board, cyl(0.12, 0.16, 1.7), k.black, [s * 3.4, 0.8, 0]);
  const chart = k.print(2048, 700, (c, W, H) => {
    c.fillStyle = "#0b0d0a";
    c.fillRect(0, 0, W, H);
    c.strokeStyle = "#2a2f27";
    c.lineWidth = 3;
    for (let x = 0; x < W; x += 128) c.strokeRect(x, -5, 128, H + 10);
    for (let y = 100; y < H; y += 140) c.strokeRect(-5, y, W + 10, 1);
    // Seamless, so it can run for ever.
    const f = (x: number) => H * 0.5 - 120 * Math.sin((x / W) * 6.283) - 70 * Math.sin((x / W) * 18.85 + 1) - 34 * Math.sin((x / W) * 50.27) - 18 * Math.sin((x / W) * 113.1 + 2);
    const line = () => {
      c.beginPath();
      for (let x = 0; x <= W; x += 6) c.lineTo(x, f(x));
    };
    line();
    c.lineTo(W, H);
    c.lineTo(0, H);
    c.fillStyle = "rgba(255,201,60,.16)";
    c.fill();
    line();
    c.strokeStyle = "#ffc93c";
    c.lineWidth = 13;
    c.lineJoin = "round";
    c.stroke();
  });
  chart.map!.wrapS = RepeatWrapping;
  chart.map!.repeat.x = 0.6;
  Object.assign(chart, { emissive: chart.color.clone(), emissiveMap: chart.map, emissiveIntensity: 0.55 });
  put(frame, new PlaneGeometry(8.5, 2.75), chart, [0, 0.45, 0.21]);
  const ticker = k.print(2048, 128, (c, W, H) => {
    c.fillStyle = "#15180f";
    c.fillRect(0, 0, W, H);
    letters(c, 84, 800);
    (["GOLD ▲", "SILVER ▲", "PLATINUM ▼", "PALLADIUM ▲"] as const).forEach((s, i) => {
      c.fillStyle = s.endsWith("▲") ? "#3ee08a" : "#ff6257";
      c.fillText(s, ((i + 0.5) / 4) * W, H / 2 + 6);
    });
  });
  ticker.map!.wrapS = RepeatWrapping;
  ticker.map!.repeat.x = 0.72;
  Object.assign(ticker, { emissive: ticker.color.clone(), emissiveMap: ticker.map, emissiveIntensity: 0.7 });
  put(frame, new PlaneGeometry(8.5, 0.72), ticker, [0, -1.45, 0.21]);

  const ingot = box(1.16, 0.44, 2, 0.07);
  const p = ingot.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const up = p.getY(i) / 0.44 + 0.5;
    p.setX(i, p.getX(i) * (1 - 0.17 * up));
    p.setZ(i, p.getZ(i) * (1 - 0.09 * up));
  }
  ingot.computeVertexNormals();
  const levels = [1, 3, 2, 4, 6];
  const bars = levels.flatMap((n, i) => {
    const g = on((i - 2) * 1.5 + 0.4, 0.3, (i % 2 ? 1 : -1) * 0.04);
    return Array.from({ length: n }, (_, j) => ({ m: put(g, ingot, i === 0 || i === 2 ? k.silver : gold, [0, 0.22 + j * 0.45, 0], [0, (j % 2 ? 1 : -1) * 0.05, 0]), y: 0.22 + j * 0.45, d: 0.2 + i * 0.13 + j * 0.1 }));
  });
  const tops = levels.map((n, i): Three => [(i - 2) * 1.5 + 0.4, n * 0.45 + B, 0.3]);
  const coins = ([["Au", gold, -4.7, 1.2, 1], ["Ag", k.silver, -3.4, 2.7, 0.72], ["Pt", k.silver, 5, 1.6, 0.85]] as const).map(([s, look, x, z, size], i) => {
    const g = on(x, z);
    const c = group(g, [0, 1.05 * size, 0], [0, 0, 0], size);
    put(c, cyl(1, 1, 0.2, 64), look, [0, 0, 0], [Math.PI / 2, 0, 0]);
    put(c, ring(0.93, 0.08, 80), look, [0, 0, 0.09]);
    put(c, ring(0.93, 0.08, 80), look, [0, 0, -0.09]);
    const face = k.print(256, 256, (q) => {
      q.fillStyle = s === "Au" ? "#e8a91e" : "#c9ced3";
      q.fillRect(0, 0, 256, 256);
      q.fillStyle = s === "Au" ? "#7a4d00" : "#4a5157";
      letters(q, 150);
      q.fillText(s, 128, 138);
    });
    Object.assign(face, { metalness: 0.5, roughness: 0.3 });
    for (const side of [0, Math.PI]) put(c, new CircleGeometry(0.84, 48), face, [0, 0, side ? -0.115 : 0.115], [0, side, 0]);
    return { c, i, size };
  });
  return {
    back: "#f5b71c", ink: true, rail: k.black, pitch: 14,
    into: [[-13, 2, 0], [-10.8, 3.6, 0.6], [-8.8, 1.6, 1.2], [-6.8, 2.6, 2.6]],
    seat: [-2.6, 1.1, 3],
    out: [[1, 1, 3.4], [4, 1.3, 3.3], [6.4, 2.6, 2.2], [7.8, 1.8, 1.8], [9.2, 3.6, 1.1], [10.8, 2.2, 0.5], [13, 2, 0]],
    gap: [0, 0],
    run(t) {
      chart.map!.offset.x = t * 0.035;
      ticker.map!.offset.x = t * 0.05;
      bars.forEach(({ m, y, d }) => {
        const f = clamp01((t - d) / 0.45);
        m.position.y = y + (1 - f * f) * 6;
        m.visible = f > 0;
      });
      coins.forEach(({ c, i, size }) => {
        c.rotation.y = t * (1.2 + i * 0.3) + i;
        c.position.y = 1.05 * size + Math.abs(Math.sin(t * 1.7 + i)) * 0.14;
      });
    },
    ball(t, at) {
      const beat = Math.max(0, t - 1.4) / 0.6;
      if (!beat) return;
      const i = Math.floor(beat) % 7;
      const f = beat % 1;
      const start = at.clone();
      if (i === 6) return;
      const a = i === 0 ? start : new Vector3(...tops[i - 1]);
      const b = i === 5 ? start : new Vector3(...tops[i]);
      at.lerpVectors(a, b, f);
      at.y += arc(f) * (i === 5 ? 2.2 : 1);
    },
  };
};

// ------------------------------------------------------------------ InkedIn
/** Set the tone, press the button: a post comes out and the likes fly. */
const post: Build = (k, on) => {
  const blue = k.mat("#0a66c2", { clearcoat: 0.9, roughness: 0.3 });
  const pale = k.mat("#ffffff", { clearcoat: 0.6 });
  const M = 0.9;
  const body = on(M, -0.8);
  put(body, box(5.4, 2.3, 2.6, 0.42), blue, [0, 1.25, 0]);
  put(body, box(4.6, 0.16, 0.9, 0.07), k.black, [0, 2.4, 0.1]);
  const panel = group(body, [0, 1.35, 1.31]);
  const knobs = Array.from({ length: 4 }, (_, i) => {
    put(panel, box(1.9, 0.09, 0.06, 0.03), k.mat("#7fb6ee"), [-1.3, 0.55 - i * 0.36, 0.02]);
    return put(panel, orb(0.16, 22), pale, [-1.3, 0.55 - i * 0.36, 0.08]);
  });
  const logo = group(panel, [1.35, 0.05, 0.04]);
  put(logo, box(1.5, 1.5, 0.16, 0.3), pale);
  put(logo, extrude(outline([[0, -0.6], [0.3, 0.06], [0.17, 0.32], [0.17, 0.52], [-0.17, 0.52], [-0.17, 0.32], [-0.3, 0.06]]), 0.07, 0.02), blue, [0.03, 0.03, 0.08], [0, 0, -0.75]);
  const slit = group(logo, [0.03, 0.03, 0.18], [0, 0, -0.75]);
  put(slit, slab(0.045, 0.5, 0.02), pale, [0, -0.28, 0]);
  put(slit, cyl(0.075, 0.075, 0.02, 20), pale, [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) for (const z of [-0.8, 0.8]) put(body, cyl(0.22, 0.26, 0.24), k.black, [s * 2.1, 0.1, z]);
  // The sheet that comes out of the top.
  const slot = group(body, [0, 2.3, 0.1]);
  const sheet = group(slot, [0, 0, 0], [-0.1, 0, 0]);
  put(sheet, box(4, 3.5, 0.07, 0.03), pale, [0, 1.75, 0]);
  put(sheet, cyl(0.34, 0.34, 0.05, 36), blue, [-1.45, 3, 0.05], [Math.PI / 2, 0, 0]);
  put(sheet, orb(0.12, 18), pale, [-1.45, 3.07, 0.08], [0, 0, 0], [1, 1, 0.4]);
  put(sheet, orb(0.2, 18), pale, [-1.45, 2.84, 0.06], [0, 0, 0], [1, 0.55, 0.4]);
  put(sheet, box(1.4, 0.16, 0.03, 0.01), k.black, [-0.2, 3.1, 0.05]);
  put(sheet, box(0.9, 0.11, 0.03, 0.01), k.grey, [-0.45, 2.86, 0.05]);
  const rows = [3.2, 3.4, 2.8, 3.3, 1.9].map((w, i) => {
    const g = group(sheet, [-1.72, 2.36 - i * 0.33, 0.05]);
    put(g, box(w, 0.13, 0.03, 0.01), i ? k.grey : blue, [w / 2, 0, 0]);
    return { g, w };
  });
  // The pen writes the lines.
  const pen = on(M, -0.8);
  const nib = group(pen);
  const stick = group(nib, [0, 0, 0], [0.62, 0, -0.55], 0.62);
  put(stick, lathe([[0, 0], [0.05, 0.12], [0.34, 1], [0.36, 1.1], [0, 1.1]], 28), k.gold);
  put(stick, lathe([[0, 1.05], [0.42, 1.05], [0.52, 1.9], [0.54, 3.4], [0.46, 4.2], [0, 4.3]]), k.black);
  put(stick, ring(0.52, 0.06), k.gold, [0, 2.1, 0], [Math.PI / 2, 0, 0]);
  // The button.
  const desk = on(-3.2, 1.7);
  put(desk, lathe([[0, 0], [1.15, 0], [1.2, 0.06], [1.1, 0.46], [1, 0.52], [0, 0.52]]), pale);
  const button = put(desk, lathe([[0, 0], [0.86, 0], [0.86, 0.3], [0.78, 0.4], [0, 0.42]]), blue, [0, 0.46, 0]);
  tag(k, desk, "Generate", [0, 0.27, 1.17], 0.3, "#ffffff", "#0a66c2").rotation.x = -0.12;
  // Reactions.
  const heart = new Shape();
  heart.moveTo(0, -0.3);
  heart.bezierCurveTo(-0.62, 0.08, -0.3, 0.46, 0, 0.18);
  heart.bezierCurveTo(0.3, 0.46, 0.62, 0.08, 0, -0.3);
  const thumb = outline([[-0.1, -0.24], [0.2, -0.24], [0.27, -0.02], [0.22, 0.09], [0.04, 0.09], [0.07, 0.32], [-0.04, 0.34], [-0.1, 0.06]]);
  const fly = on(M, -0.6);
  const likes = Array.from({ length: 9 }, (_, i) => {
    const g = group(fly);
    const kind = i % 3;
    put(g, cyl(0.42, 0.42, 0.16, 36), kind === 0 ? blue : kind === 1 ? k.red : k.mat("#1aa260"), [0, 0, 0], [Math.PI / 2, 0, 0]);
    if (kind === 1) put(g, extrude(heart, 0.05, 0.015), pale, [0, -0.03, 0.08], [0, 0, 0], 0.8);
    else if (kind === 0) {
      put(g, extrude(thumb, 0.05, 0.015), pale, [0.02, -0.02, 0.08]);
      put(g, box(0.1, 0.28, 0.07, 0.02), pale, [-0.19, -0.1, 0.1]);
    } else for (const a of [0, 1, 2, 3]) put(g, box(0.09, 0.5, 0.06, 0.03), pale, [0, 0, 0.1], [0, 0, (a * Math.PI) / 4]);
    return { g, i };
  });
  const CYCLE = 6.4;
  return {
    back: "#dbe8f7", ink: true, rail: blue, pitch: 13,
    into: [[-13, 2, 0], [-10.6, 2.6, 0.2], ...loop(-8.3, 1.5, 1.7, 0.8).slice(1), [-5.6, 1.9, 1.5]],
    seat: [-3.2, 0.88 + B, 1.7],
    out: [[-1, 1.2, 2.6], [1.6, 1.1, 2.9], [4.4, 1.2, 2.3], [6.6, 2.8, 1.5], [8.6, 3.2, 0.9], [10.6, 2.2, 0.3], [13, 2, 0]],
    gap: [1.5, 1.4],
    run(t) {
      const c = t % CYCLE;
      button.position.y = 0.46 - Math.exp(-c * 7) * 0.2;
      const shake = ramp(c, 0.1, 0.3) - ramp(c, 1.3, 1.6);
      body.position.x = M + Math.sin(t * 48) * 0.025 * shake;
      knobs.forEach((o, i) => (o.position.x = -1.3 + Math.sin(t * (0.9 + i * 0.23) + i * 1.9) * 0.78));
      const up = spring(clamp01((c - 0.35) / 1.1)) * (1 - ramp(c, 5.9, 6.3));
      sheet.position.y = -3.45 + up * 3.45;
      sheet.visible = up > 0.01;
      const write = clamp01((c - 1.5) / 2.6) * rows.length;
      rows.forEach(({ g }, i) => {
        const s = clamp01(write - i);
        g.visible = s > 0;
        g.scale.x = Math.max(0.01, s);
      });
      const i = Math.min(rows.length - 1, Math.floor(write));
      const s = clamp01(write - i);
      const near = ramp(c, 1.1, 1.5) - ramp(c, 4.1, 4.6);
      nib.position.set(mix(3.6, -1.72 + rows[i].w * s, near), mix(3.4 + Math.sin(t * 1.5) * 0.15, 2.3 + 2.36 - i * 0.33 + Math.sin(t * 30) * 0.04, near), mix(1.2, 0.36, near));
      likes.forEach(({ g, i: j }) => {
        const a = (c - 4 - j * 0.16) / 1.9;
        g.visible = a > 0 && a < 1;
        g.position.set(((j * 37) % 9) * 0.55 - 2.2 + Math.sin(a * 5 + j) * 0.25, 3.3 + a * 4.4, 0.9 + (j % 3) * 0.25);
        g.scale.setScalar(Math.max(0.001, Math.sin(clamp01(a) * Math.PI) ** 0.5 * (0.8 + (j % 3) * 0.18)));
        g.rotation.set(0, Math.sin(t * 2 + j) * 0.4, Math.sin(t * 3 + j) * 0.2);
      });
    },
    ball(t, at) {
      const c = t % CYCLE;
      const jump = clamp01((c - (CYCLE - 0.95)) / 0.95);
      at.y += c < CYCLE - 0.95 ? Math.abs(Math.sin(c * 5)) * Math.exp(-c * 1.6) * 0.6 - Math.exp(-c * 7) * 0.2 : arc(jump) * 1.9;
    },
  };
};

// ------------------------------------------------------------------ SwissInsight
/** Ask in plain words, and a cable car takes you over the data. */
const alps: Build = (k, on) => {
  const rock = k.mat("#f3f0ea", { flatShading: true, roughness: 0.75, clearcoat: 0 });
  const slate = k.mat("#5b6470", { flatShading: true, roughness: 0.85, clearcoat: 0 });
  const rnd = random(23);
  const peak = (x: number, z: number, h: number, r: number) => {
    const g = on(x, z, rnd() * 6);
    const make = (from: number, look: Material) => {
      const pts: [number, number][] = Array.from({ length: 7 }, (_, i) => {
        const f = mix(from, 1, i / 6);
        return [r * (1 - f) ** 0.92 + (i === 6 ? 0 : 0.02), h * f];
      });
      const m = lathe(pts, 9);
      const p = m.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [a, y] = [Math.atan2(p.getZ(i), p.getX(i)), p.getY(i)];
        const d = 1 + 0.16 * Math.sin(a * 3 + y * 1.3 + x) + 0.09 * Math.sin(a * 5 - y * 2.1);
        p.setX(i, p.getX(i) * d);
        p.setZ(i, p.getZ(i) * d);
      }
      m.computeVertexNormals();
      put(g, m, look, [0, 0, 0], [0, 0, 0], look === rock ? [1.015, 1.005, 1.015] : 1);
    };
    make(0, slate);
    make(0.42, rock);
  };
  peak(-3.9, -2.2, 4.1, 2.5);
  peak(0.3, -3.2, 6.1, 3.5);
  peak(4.1, -2.2, 4.8, 2.7);
  peak(-1.9, -1.6, 2.6, 1.7);
  peak(2.2, -1.2, 2.1, 1.5);
  // Pylons and rope.
  const A: Three = [-4.4, 4.5, 0.9];
  const Z: Three = [4.8, 5.4, 0.9];
  for (const [x, y, z] of [A, Z]) {
    const g = on(x, z);
    for (const s of [-1, 1]) put(g, cyl(0.07, 0.11, y + 0.1, 12), k.silver, [s * 0.32, y / 2, 0], [0, 0, s * 0.07]);
    put(g, box(1.1, 0.16, 0.5, 0.06), k.black, [0, y + 0.05, 0]);
    put(g, cyl(0.24, 0.24, 0.1, 28), k.yellow, [0, y + 0.02, 0.28], [Math.PI / 2, 0, 0]);
  }
  const rope = (f: number): Three => [mix(A[0], Z[0], f), mix(A[1], Z[1], f) - arc(f) * 0.75, 0.9];
  const line = on(0, 0);
  put(line, tube(Array.from({ length: 15 }, (_, i) => rope(i / 14)), 0.035, 60, false, 6), k.black);
  const car = group(on(0, 0));
  const cabin = group(car, [0, -1.75, 0]);
  put(car, tube([[0, 0.05, 0], [0.12, -0.3, 0], [0, -0.75, 0]], 0.05, 20), k.black);
  put(car, box(0.5, 0.16, 0.2, 0.06), k.black, [0, 0.05, 0]);
  put(cabin, box(2, 0.62, 1.55, 0.2), k.red, [0, -0.52, 0]);
  put(cabin, box(2.05, 0.17, 1.6, 0.08), k.red, [0, 0.95, 0]);
  for (const x of [-0.9, 0.9]) for (const z of [-0.66, 0.66]) put(cabin, slab(0.08, 1.3, 0.08), k.red, [x, 0.28, z]);
  put(cabin, box(0.44, 0.14, 0.03, 0.01), k.white, [0, -0.52, 0.785]);
  put(cabin, box(0.14, 0.44, 0.03, 0.01), k.white, [0, -0.52, 0.786]);
  // What the data knows, canton by canton.
  const pins = ([["ZH", -2.9, 1.5, 0.6], ["BE", -1.1, 1.8, 0.95], ["ZG", 0.7, 1.5, 0.75], ["VD", 2.4, 1.8, 0.55], ["GE", 3.9, 1.5, 0.9]] as const).map(([s, x, z, h], i) => {
    const g = on(x, z);
    put(g, cyl(0.09, 0.09, h, 18), i % 2 ? k.white : k.gold, [0, h / 2, 0]);
    const flag = group(g, [0, h, 0]);
    put(flag, orb(0.24, 22), i % 2 ? k.white : k.gold);
    const t = tag(k, flag, s, [0, 0.62, 0], 0.5, "#ffffff", "#c4161c");
    return { flag, t, f: (x - A[0]) / (Z[0] - A[0]) };
  });
  const ask = bubble(k, on(-1.3, 1.4), "Startups in Zürich?", [0, 6.2, 0], -1);
  tree(on(-5, 1.4), k, [0, 0, 0], 1);
  tree(on(-4.3, 2), k, [0, 0, 0], 0.7);
  tree(on(5.3, 1.8), k, [0, 0, 0], 1.1);
  const ride = (t: number) => 0.5 - 0.5 * Math.cos(Math.max(0, t) * 0.55);
  const F0 = 0.06;
  const at0 = (t: number) => F0 + ride(t) * 0.88;
  const low = -1.75 - 0.21 + B;
  const start = rope(F0);
  return {
    back: "#d3202a", pitch: 11,
    into: [[-13, 2, 0], [-10.6, 2.4, 0.3], [-8.6, 4, 0.7], [-6.8, 3.7, 0.9]],
    seat: [start[0], start[1] + low, 0.9],
    out: [[-1.6, 1.7, 2.6], [1.4, 0.95, 3.3], [4.4, 1.1, 2.8], [6.8, 3, 1.6], [8.4, 1.6, 1], [10, 2.7, 0.5], [13, 2, 0]],
    gap: [1.5, 1.6],
    run(t) {
      const f = at0(t);
      car.position.set(...rope(f));
      car.rotation.z = Math.sin(Math.max(0, t) * 0.55) * -0.09 + Math.sin(t * 2.1) * 0.02;
      pins.forEach(({ flag, t: card, f: mine }) => {
        const near = Math.exp(-(((f - mine) / 0.1) ** 2));
        flag.scale.setScalar(1 + near * 0.55);
        card.position.y = 0.55 + near * 0.12;
      });
      pop(ask, spring(clamp01(t * 2.2 - 0.6)) * (1 - ramp(t % 11.4, 4.4, 4.7) * (t > 4 ? 1 : 0)));
    },
    ball(t, at) {
      const [x, y, z] = rope(at0(t));
      const a = Math.sin(Math.max(0, t) * 0.55) * -0.09 + Math.sin(t * 2.1) * 0.02;
      at.set(x - Math.sin(a) * low, y + Math.cos(a) * low, z);
    },
  };
};

// ------------------------------------------------------------------ DreamTransport
/** Neumarkt in small, with one bus that is always on time. */
const town: Build = (k, on) => {
  const R = 3.5;
  const base = on(0, 0);
  put(base, lathe([[4.7, -0.1], [4.9, 0], [4.86, 0.2], [4.7, 0.3], [4.55, 0.3], [0, 0.3]], 96), k.mat("#45b45f", { roughness: 0.8, clearcoat: 0 }));
  const road = k.mat("#2b3036", { roughness: 0.85, clearcoat: 0 });
  put(base, lathe([[R + 0.62, 0.28], [R + 0.6, 0.34], [R - 0.6, 0.34], [R - 0.62, 0.28]], 96), road);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    put(base, slab(0.06, 0.01, 0.4), k.white, [Math.cos(a) * R, 0.35, Math.sin(a) * R], [0, -a, 0]);
  }
  const house = (x: number, z: number, w: number, h: number, colour: string, turn = 0) => {
    const g = on(x, z, turn);
    const wall = k.mat(colour, { roughness: 0.6 });
    put(g, box(w, h, w * 0.9, 0.05), wall, [0, h / 2 + 0.28, 0]);
    put(g, extrude(outline([[-w / 2 - 0.1, 0], [w / 2 + 0.1, 0], [0, w * 0.72]]), w * 0.9 + 0.1, 0.03), k.mat("#c8452f", { roughness: 0.7 }), [0, h + 0.27, -w * 0.45 - 0.05]);
    const n = Math.max(1, Math.floor(h / 0.62));
    for (let r = 0; r < n; r++) for (const s of [-1, 1]) put(g, box(w * 0.2, 0.3, 0.05, 0.02), (r + s) % 3 ? k.pane : k.lamp, [s * w * 0.24, 0.72 + r * 0.6, w * 0.45]);
  };
  house(-1.5, -0.9, 1.25, 1.6, "#ffd9a0", 0.25);
  house(-0.2, -1.6, 1.2, 2.2, "#f7f3e8");
  house(1.2, -1.2, 1.3, 1.5, "#ff9d7a", -0.2);
  house(-1.1, 0.75, 1.05, 1, "#a8d8ff", 0.3);
  house(1.55, 0.35, 1.05, 1.15, "#ffe27a", -0.35);
  // The church in the middle, and the tower clock everybody looks at.
  const church = on(0.25, 0.1);
  put(church, box(0.95, 3.3, 0.95, 0.06), k.white, [0, 1.9, 0]);
  put(church, lathe([[0.76, 0], [0.62, 0.3], [0.7, 0.62], [0.42, 1], [0.12, 1.2], [0.05, 1.9], [0, 1.95]], 24), k.mat("#2f7d6b", { roughness: 0.5 }), [0, 3.55, 0]);
  put(church, orb(0.09, 12), k.gold, [0, 5.55, 0]);
  put(church, cyl(0.34, 0.34, 0.06, 32), k.white, [0, 3, 0.49], [Math.PI / 2, 0, 0]);
  put(church, ring(0.34, 0.04, 40), k.gold, [0, 3, 0.52]);
  const hand = group(church, [0, 3, 0.55]);
  put(hand, slab(0.05, 0.28, 0.02), k.black, [0, 0.12, 0]);
  // Stops, and the lines between them.
  const stops = [0.3, 1.75, 3.1, 4.6].map((a) => {
    const g = on(Math.cos(a) * 4.35, Math.sin(a) * 4.35);
    put(g, cyl(0.045, 0.045, 1.5, 12), k.silver, [0, 1, 0]);
    const s = group(g, [0, 1.85, 0]);
    put(s, cyl(0.36, 0.36, 0.08, 36), k.yellow, [0, 0, 0], [Math.PI / 2, 0, 0]);
    put(s, new CircleGeometry(0.34, 36), k.print(128, 128, (c) => {
      c.fillStyle = "#0a7a45";
      c.fillRect(0, 0, 128, 128);
      c.fillStyle = "#ffd23e";
      letters(c, 92);
      c.fillText("H", 64, 69);
    }), [0, 0, 0.05]);
    return { s, a };
  });
  const net = on(0, 0);
  const lines = [[0, 2], [0, 1], [1, 2], [2, 3]].map(([i, j], n) => {
    const [a, b] = [stops[i].a, stops[j].a];
    const side = n ? 0.62 : 1.25;
    const at = (f: number): Three => [mix(Math.cos(a), Math.cos(b), f) * 4.35, 2.1 + arc(f) * 2.4 * side, mix(Math.sin(a), Math.sin(b), f) * 4.35];
    const m = put(net, tube(Array.from({ length: 13 }, (_, q) => at(q / 12)), 0.035, 60, false, 6), k.glow(["#ff4d6d", "#ffd23e", "#7a66fa", "#ff8a1f"][n], 0.9));
    const dot = put(net, orb(0.14, 16), k.glow(["#ff4d6d", "#ffd23e", "#7a66fa", "#ff8a1f"][n], 1.2));
    m.castShadow = dot.castShadow = false;
    return { m, dot, at, n };
  });
  const car = group(on(0, 0));
  const b = group(car, [0, 0.33, 0], [0, 0, 0], 0.66);
  put(b, box(1.2, 1.2, 3, 0.22), k.yellow, [0, 0.96, 0]);
  put(b, box(1.23, 0.52, 2.7, 0.1), k.pane, [0, 1.15, -0.02]);
  put(b, box(1.02, 0.6, 3.04, 0.1), k.pane, [0, 1.12, 0]);
  for (const z of [-0.95, -0.32, 0.32, 0.95]) put(b, box(1.245, 0.52, 0.07, 0.02), k.yellow, [0, 1.15, z]);
  put(b, box(1.215, 0.1, 3.02, 0.03), k.white, [0, 0.64, 0]);
  const wheels: Mesh[] = [];
  for (const s of [-1, 1]) {
    put(b, orb(0.1, 14), k.lamp, [s * 0.4, 0.56, 1.5], [0, 0, 0], [1, 1, 0.5]);
    for (const z of [-0.95, 0.95]) wheels.push(put(b, cyl(0.31, 0.31, 0.2, 24), k.black, [s * 0.54, 0.31, z], [0, 0, Math.PI / 2]));
  }
  tree(on(-2.3, -0.2), k, [0, 0.28, 0], 0.9);
  tree(on(2.4, -0.4), k, [0, 0.28, 0], 1);
  tree(on(0.6, 1.5), k, [0, 0.28, 0], 0.8);
  tree(on(-0.2, 1.8), k, [0, 0.28, 0], 0.65);
  // It slows down at every stop.
  const drive = (t: number) => {
    const s = Math.max(0, t) * 0.62 + 3.78;
    return -(s + 0.12 * Math.sin(s * 4));
  };
  const top = 0.33 + 1.57 * 0.66 + B;
  const a0 = drive(0);
  return {
    back: "#7cc7f7", ink: true, rail: k.white, pitch: 24, look: 2.1,
    into: [[-13, 2, 0], [-10.8, 3.8, 0.3], [-8.4, 3.9, 1], [-6, 3, 1.7]],
    seat: [Math.cos(a0) * R, top, Math.sin(a0) * R],
    out: [[-1.4, 1.4, 5.4], [1.4, 1, 6], [4.4, 1, 5.2], [6.8, 1.6, 3.4], ...loop(9.2, 1.3, 1.6, 1.3).slice(1), [11.8, 2, 0.2], [13, 2, 0]],
    gap: [2.4, 3.3],
    run(t) {
      const a = drive(t);
      car.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
      car.rotation.set(0, -a + Math.PI, 0);
      b.position.y = 0.33 + Math.abs(Math.sin(t * 9)) * 0.02;
      wheels.forEach((w) => (w.rotation.x = t * 6));
      hand.rotation.z = -t * 1.2;
      stops.forEach(({ s, a: mine }) => {
        const d = Math.cos(a - mine);
        s.scale.setScalar(1 + 0.5 * ramp(d, 0.86, 1));
        s.rotation.y = Math.sin(t * 1.5 + mine) * 0.3;
      });
      lines.forEach(({ m, dot, at, n }) => {
        const f = clamp01((t - 1 - n * 0.35) / 0.9);
        m.visible = dot.visible = f > 0;
        m.geometry.setDrawRange(0, Math.floor((m.geometry.index!.count * f) / 36) * 36);
        dot.position.set(...at((t * 0.45 + n * 0.3) % 1));
      });
    },
    ball(t, at) {
      const a = drive(t);
      at.set(Math.cos(a) * R, top + Math.abs(Math.sin(t * 4.5)) * 0.1, Math.sin(a) * R);
    },
  };
};

// ------------------------------------------------------------------ Klebl AI
/** A blueprint stands up and gets checked; the crane has picked up the ball. */
const site: Build = (k, on) => {
  const concrete = k.mat("#e9eaec", { roughness: 0.85, clearcoat: 0 });
  const chalk = k.glow("#bcd4ff", 0.85);
  const plan = on(0.8, 0);
  const flat = (x: number, z: number, w: number, d: number) => (put(plan, slab(w, 0.015, d), chalk, [x, 0.012, z]).castShadow = false);
  for (let i = -5; i <= 5; i++) {
    flat(i * 1.1, 0, 0.02, 9);
    if (Math.abs(i) < 5) flat(0, i * 1.1 * 0.82, 12, 0.02);
  }
  const [X, Z] = [[-2.1, 0.1, 2.3], [-1.5, 1]];
  for (const x of X) for (const z of Z) {
    put(plan, ring(0.55, 0.03, 40), chalk, [x, 0.03, z], [Math.PI / 2, 0, 0]).castShadow = false;
  }
  const parts: { o: Object3D; y: number; d: number }[] = [];
  const part = (w: number, h: number, d: number, at: Three, delay: number, look: Material = concrete) => parts.push({ o: put(plan, box(w, h, d, 0.03), look, at), y: at[1], d: delay });
  X.forEach((x, i) => Z.forEach((z, j) => {
    part(0.8, 0.18, 0.8, [x, 0.09, z], i * 0.09 + j * 0.05);
    part(0.42, 1.95, 0.42, [x, 1.15, z], 0.25 + i * 0.12 + j * 0.06);
  }));
  Z.forEach((z, j) => part(5, 0.4, 0.4, [0.1, 2.3, z], 0.95 + j * 0.14));
  X.forEach((x, i) => part(0.36, 0.34, 2.2, [x, 2.27, -0.25], 1.2 + i * 0.1));
  part(5.1, 0.16, 3.1, [0.1, 2.58, -0.25], 1.6);
  part(0.42, 1.5, 0.42, [-2.1, 3.4, -1.5], 1.9);
  part(0.42, 1.5, 0.42, [0.1, 3.4, -1.5], 2);
  part(2.7, 0.36, 0.4, [-1, 4.3, -1.5], 2.25);
  // The crane.
  const steel = k.mat("#ffb81c", { clearcoat: 0.6 });
  const crane = on(-3.7, -1.7);
  const H = 6.3;
  put(crane, box(1.7, 0.4, 1.7, 0.08), k.black, [0, 0.2, 0]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) put(crane, slab(0.11, H, 0.11), steel, [a * 0.33, H / 2 + 0.2, b * 0.33]);
  for (let y = 0.6; y < H; y += 0.66) for (const s of [-1, 1]) {
    put(crane, slab(0.06, 0.94, 0.05), steel, [0, y + 0.2, s * 0.33], [0, 0, (Math.round(y / 0.66) % 2 ? 1 : -1) * 0.78]);
    put(crane, slab(0.05, 0.94, 0.06), steel, [s * 0.33, y + 0.2, 0], [(Math.round(y / 0.66) % 2 ? 1 : -1) * 0.78, 0, 0]);
  }
  const head = group(crane, [0, H + 0.3, 0]);
  put(head, box(1, 0.8, 0.9, 0.1), k.white, [0.1, 0.2, 0.1]);
  put(head, box(0.5, 0.42, 0.94, 0.05), k.pane, [0.42, 0.26, 0.1]);
  for (const [y, z] of [[0.75, -0.22], [0.75, 0.22], [1.2, 0]]) put(head, slab(8, 0.08, 0.08), steel, [2.4, y, z]);
  for (let x = -1.2; x < 6.2; x += 0.62) for (const s of [-1, 1]) put(head, slab(0.05, 0.6, 0.05), steel, [x, 0.97, s * 0.11], [s * 0.45, 0, (Math.round(x / 0.62) % 2 ? 1 : -1) * 0.7]);
  put(head, box(0.9, 0.9, 0.8, 0.06), k.stone, [-1.5, 0.5, 0]);
  const REACH = 5.2;
  const trolley = group(head, [REACH, 0.66, 0]);
  put(trolley, box(0.6, 0.16, 0.6, 0.05), k.black);
  const cable = put(trolley, cyl(0.025, 0.025, 1, 8), k.black);
  const hook = group(trolley);
  put(hook, box(0.5, 0.24, 0.3, 0.08), k.red, [0, 0.12, 0]);
  for (const s of [-1, 1]) put(hook, tube([[0, 0, 0], [s * 0.42, -0.2, 0], [s * 0.6, -0.6, 0], [s * 0.4, -1, 0]], 0.035, 24), k.black);
  // The scanner, and what it has found.
  const beam = put(plan, new PlaneGeometry(0.06, 4.6), k.glow("#7dffb0", 1.4), [0, 2.3, 1.7]);
  beam.castShadow = false;
  const frame = (w: number, h: number, d: number) => {
    const g = new Group();
    const look = k.glow("#7dffb0", 1.1);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      put(g, slab(0.05, h, 0.05), look, [(a * w) / 2, 0, (b * d) / 2]);
      put(g, slab(w, 0.05, 0.05), look, [0, (a * h) / 2, (b * d) / 2]);
      put(g, slab(0.05, 0.05, d), look, [(a * w) / 2, (b * h) / 2, 0]);
    }
    g.traverse((o) => (o.castShadow = false));
    return g;
  };
  const marks = ([["Column 0.98", 0.1, 1.15, 1, 0.8, 2.1, 0.8], ["Beam 0.96", 1.25, 2.3, 1, 1.8, 0.62, 0.62]] as const).map(([s, x, y, z, w, h, d], i) => {
    const g = group(plan, [x, y, z]);
    g.add(frame(w, h, d));
    tag(k, g, s, [0.4, h / 2 + 0.3, d / 2 + 0.04], 0.38, "#7dffb0", "#04203a").castShadow = false;
    return { g, i };
  });
  const mine = group(on(0, 0));
  mine.add(frame(1.4, 1.4, 1.4));
  tag(k, mine, "Ball 0.99", [0, 0.95, 0.74], 0.38, "#7dffb0", "#04203a").castShadow = false;
  const CYCLE = 12;
  const swing = (t: number) => -0.38 - 0.17 * Math.sin(t * 0.5);
  const place = (t: number, at: Vector3) => {
    const a = swing(t);
    const drop = 2.7 + 0.35 * Math.sin(t * 0.8);
    const lag = 0.16 * Math.cos(t * 0.5 + 0.6);
    // The jib turns over the site; the ball hangs behind a little.
    return at.set(-3.7 + Math.cos(a) * REACH, H + 0.96 - drop - 0.55, -1.7 - Math.sin(a) * REACH + lag);
  };
  const first = place(0, new Vector3());
  return {
    back: "#1d4fb8", pitch: 15,
    into: [[-13, 2, 0], [-10.8, 1.6, 0.6], [-8.6, 3, 1.4], [-6.2, 5, 2], [-3.2, 5.6, 1.6]],
    seat: [first.x, first.y, first.z],
    out: [[3.6, 3.4, 1.4], [5.2, 2, 2.4], [7, 1, 2.2], [9, 1.2, 1.4], [11, 2.4, 0.5], [13, 2, 0]],
    gap: [3, 2],
    run(t) {
      const c = t % CYCLE;
      const gone = ramp(c, CYCLE - 0.7, CYCLE);
      parts.forEach(({ o, y, d }) => {
        const f = clamp01((c - d) / 0.42);
        o.position.y = y + (1 - f * f) * 5 - gone * (y + 1.4);
        o.visible = f > 0 && gone < 0.98;
      });
      head.rotation.y = swing(t);
      const at = place(t, new Vector3());
      const drop = 2.7 + 0.35 * Math.sin(t * 0.8);
      cable.scale.y = drop - 0.3;
      cable.position.y = -(drop - 0.3) / 2;
      hook.position.y = -drop + 0.32;
      const scan = ramp(c, 3, 5.4);
      beam.visible = c > 2.9 && c < 5.5;
      beam.position.x = -3 + scan * 6.4;
      marks.forEach(({ g, i }) => pop(g, spring(clamp01((scan - 0.45 - i * 0.2) * 7)) * (1 - ramp(c, CYCLE - 1.4, CYCLE - 1))));
      mine.position.copy(at);
      pop(mine, spring(clamp01((c - 5.6) * 3)) * (1 - ramp(c, CYCLE - 1.4, CYCLE - 1)));
    },
    ball: (t, at) => void place(t, at),
  };
};

// ------------------------------------------------------------------ UdS OP
/** One operator, many jobs, nothing dropped. */
const juggler: Build = (k, on) => {
  const pink = k.mat("#ff5fa2", { clearcoat: 0.9 });
  const stage = on(0, 0);
  put(stage, lathe([[0, 0], [2.2, 0], [2.3, 0.08], [2.15, 0.6], [2, 0.68], [0, 0.68]], 72), k.mat("#2a0f6b", { clearcoat: 0.8 }));
  put(stage, ring(2.12, 0.05, 90), k.glow("#ffc93c", 1), [0, 0.62, 0], [Math.PI / 2, 0, 0]);
  const S = 1.45;
  const r = robot(k, k.mat("#ffffff", { clearcoat: 1, roughness: 0.25 }), "happy");
  const bot = group(stage, [0, 0.68, 0], [0, 0, 0], S);
  bot.add(r.g);
  put(r.g, extrude(outline([[-0.3, 0.16], [-0.3, -0.16], [0, 0], [0.3, 0.16], [0.3, -0.16], [0, 0]]), 0.08, 0.03), pink, [0, 1.32, 0.42]);
  // The windows it works in, hanging in the air behind.
  const window3 = (x: number, y: number, z: number, w: number, h: number, bar: Material, body: Material, turn: number) => {
    const g = on(x, z, turn);
    const o = group(g, [0, y, 0]);
    put(o, box(w, h, 0.16, 0.12), body);
    put(o, box(w, 0.4, 0.19, 0.1), bar, [0, h / 2 - 0.2, 0.004]);
    [k.red, k.yellow, k.white].forEach((m, i) => put(o, orb(0.07, 14), m, [-w / 2 + 0.26 + i * 0.22, h / 2 - 0.2, 0.1], [0, 0, 0], [1, 1, 0.5]));
    return { o, y, x };
  };
  const wins = [
    window3(-3.7, 4.7, -1.8, 3.3, 2.2, k.yellow, k.black, 0.25),
    window3(3.7, 4.9, -1.8, 3.3, 2.3, pink, k.white, -0.25),
    window3(-4.1, 1.75, -0.9, 2.6, 1.8, k.mat("#35c8f5"), k.white, 0.3),
    window3(4.1, 1.85, -0.9, 2.6, 1.9, k.green, k.white, -0.3),
  ];
  const typing = [1.4, 2.1, 0.9, 1.7].map((w, i) => {
    const g = group(wins[0].o, [-1.35, 0.38 - i * 0.36, 0.1]);
    put(g, box(w, 0.14, 0.05, 0.02), [k.lamp, k.light, k.glow("#3ee08a", 0.9), k.light][i], [w / 2, 0, 0]);
    return g;
  });
  const search = group(wins[1].o, [0, 0.2, 0.1]);
  put(search, box(2.5, 0.42, 0.08, 0.2), k.mat("#e9e4f7"));
  const lens = group(search, [1, 0, 0.12]);
  put(lens, ring(0.17, 0.045, 30), k.black, [0, 0.03, 0]);
  put(lens, box(0.07, 0.24, 0.06, 0.02), k.black, [0.17, -0.17, 0], [0, 0, 0.8]);
  for (let i = 0; i < 2; i++) put(wins[1].o, box(2.3 - i * 0.8, 0.13, 0.04, 0.02), k.grey, [-0.1 - i * 0.4, -0.34 - i * 0.3, 0.1]);
  const files = Array.from({ length: 3 }, (_, i) => put(wins[2].o, box(0.56, 0.66, 0.1, 0.06), [k.yellow, pink, k.green][i], [(i - 1) * 0.74, -0.18, 0.1]));
  const chart = Array.from({ length: 5 }, (_, i) => put(wins[3].o, box(0.3, 1, 0.1, 0.05), i % 2 ? k.green : k.yellow, [(i - 2) * 0.44, 0, 0.1]));
  // What it keeps in the air, next to the ball.
  const air = on(0, 0);
  const folder = group(air);
  put(folder, box(1, 0.72, 0.2, 0.08), k.yellow);
  put(folder, box(0.42, 0.2, 0.18, 0.06), k.yellow, [-0.26, 0.4, 0]);
  put(folder, box(0.8, 0.5, 0.06, 0.02), k.white, [0.04, 0.12, -0.12]);
  const world = group(air);
  put(world, orb(0.45), k.mat("#2f8df5", { clearcoat: 1 }));
  for (const a of [0, 1, 2]) put(world, ring(0.455, 0.022, 48), k.white, [0, 0, 0], [0, (a * Math.PI) / 3, 0]);
  put(world, ring(0.455, 0.022, 48), k.white, [0, 0, 0], [Math.PI / 2, 0, 0]);
  const mail = group(air);
  put(mail, box(1, 0.68, 0.16, 0.05), k.white);
  put(mail, tube([[-0.44, 0.28, 0.1], [0, -0.06, 0.1], [0.44, 0.28, 0.1]], 0.035, 30), k.red);
  const things = [folder, world, mail];
  const LAP = 2.5;
  const hand = (s: number): Three => [s * 1.75, 2.75, 1.35];
  /** The cascade: hand to hand, always over the middle. */
  const cascade = (p: number, at: Vector3) => {
    const q = ((p % 1) + 1) % 1;
    const s = q < 0.5 ? -1 : 1;
    const f = (q % 0.5) * 2;
    const hold = clamp01(f / 0.22);
    const fly = clamp01((f - 0.22) / 0.78);
    const [a, b] = [hand(s), hand(-s)];
    if (fly <= 0) return at.set(a[0] + s * 0.35 * Math.cos(hold * Math.PI), a[1] - Math.sin(hold * Math.PI) * 0.35, a[2]);
    return at.set(mix(a[0] - s * 0.35, b[0] - s * 0.35 * -1, fly), a[1] + arc(fly) * 3.9, a[2] + arc(fly) * 0.2 * s);
  };
  const v = new Vector3();
  const zero = cascade(0, new Vector3());
  return {
    back: "#6a35e0", pitch: 10,
    into: [[-13, 2, 0], [-10.8, 2.9, 0.6], [-8.6, 1.5, 1.3], [-6.4, 1.2, 2], [-4.2, 2.6, 2]],
    seat: [zero.x, zero.y, zero.z],
    out: [[0, 1.6, 3.2], [2.4, 1, 3.5], [5, 1.2, 2.8], ...loop(8.3, 1.3, 2, 1.5).slice(1), [11.2, 1.9, 0.3], [13, 2, 0]],
    gap: [1.4, 1.8],
    run(t) {
      const p = t / LAP;
      things.forEach((o, i) => {
        o.position.copy(cascade(p + (i + 1) / 4, v));
        o.rotation.set(Math.sin(t * 2 + i) * 0.4, t * (2 + i * 0.5), Math.sin(t * 3 + i) * 0.3);
      });
      r.arms.forEach((a, i) => {
        const beat = Math.sin((p * 4 + (i ? 1 : 0)) * Math.PI);
        a.rotation.set(-0.9 + beat * 0.28, 0, (i ? 1 : -1) * 0.25);
      });
      r.head.rotation.set(-0.3 + Math.sin(t * 5) * 0.04, Math.sin(p * Math.PI * 4) * 0.22, 0);
      r.g.position.y = Math.abs(Math.sin(p * Math.PI * 4)) * 0.05;
      wins.forEach(({ o, y }, i) => {
        o.position.y = y + Math.sin(t * 1.2 + i * 1.7) * 0.14;
        o.rotation.z = Math.sin(t * 0.8 + i) * 0.03;
      });
      typing.forEach((g, i) => (g.scale.x = Math.max(0.01, clamp01(((t * 1.6) % 6) - i))));
      lens.position.x = Math.sin(t * 1.6) * 0.95;
      files.forEach((f, i) => (f.position.y = -0.18 + Math.max(0, Math.sin(t * 2.4 - i * 1.3)) * 0.2));
      chart.forEach((c, i) => {
        const h = 0.5 + 0.35 * Math.sin(t * 2 + i * 1.4);
        c.scale.y = h;
        c.position.y = -0.8 + h / 2;
      });
    },
    ball: (t, at) => void cascade(t / LAP, at),
  };
};

// ------------------------------------------------------------------ VoiceOasis
/** Noise goes in on the left, a clear voice comes out on the right. */
const oasis: Build = (k, on) => {
  const sand = k.mat("#ffd79a", { roughness: 0.9, clearcoat: 0 });
  const isle = on(0, 0);
  put(isle, lathe([[5.2, -0.1], [5.2, 0], [4.7, 0.13], [3.8, 0.27], [2.9, 0.33], [2, 0.34], [0, 0.34]], 80), sand);
  const water = k.mat("#12b5b0", { roughness: 0.06, clearcoat: 1 });
  put(isle, cyl(2.35, 2.35, 0.06, 72), water, [1.7, 0.33, 1.25], [0, 0, 0], [1, 1, 0.62]);
  const ripples = Array.from({ length: 4 }, () => {
    const m = put(isle, ring(1, 0.02, 80), k.light, [1.7, 0.37, 1.25], [Math.PI / 2, 0, 0]);
    m.castShadow = false;
    return m;
  });
  for (const [x, z, s] of [[-0.6, 2.2, 0.32], [3.9, 1.9, 0.38], [3.6, 0.2, 0.26], [-0.4, 0.6, 0.24]]) put(isle, orb(s, 12), k.stone, [x, 0.36, z], [0, x, 0], [1.2, 0.7, 1]);
  // Two palms.
  const palms = ([[3, -1.1, 4.1, 0.55, 1.25], [4.2, -0.5, 2.8, 0.75, 0.95]] as const).map(([x, z, h, lean, size]) => {
    const g = on(x, z);
    put(g, tube([[0, 0.2, 0], [lean * 0.2, h * 0.4, 0], [lean, h, 0]], 0.17 * size, 50, false, 14), k.wood);
    for (let y = 0.6; y < h; y += 0.34) put(g, ring(0.17 * size, 0.03, 20), k.mat("#8a5228", { clearcoat: 0 }), [lean * (y / h) ** 1.7, y, 0], [Math.PI / 2, 0.12, 0]);
    const p = palm(g, k, size);
    p.crown.position.set(lean, h, 0);
    return p;
  });
  // The voice: a row of bars through a golden gate.
  const N = 27;
  const row = on(0, -0.4);
  const dark = k.mat("#7a2618", { clearcoat: 0.4 });
  const clear = k.mat("#ffffff", { clearcoat: 1, roughness: 0.2 });
  const GATE = 11;
  const X = (i: number) => -4.7 + i * 0.36;
  const bars = Array.from({ length: N }, (_, i) => {
    const look = i < GATE ? dark : clear;
    const o = put(row, cyl(0.12, 0.12, 1, 18), look, [X(i), 0, 0]);
    return { o, a: put(row, orb(0.12, 16), look, [X(i), 0, 0]), b: put(row, orb(0.12, 16), look, [X(i), 0, 0]) };
  });
  const gate = on(X(GATE - 0.5), -0.4);
  const halo = group(gate, [0, 2.55, 0], [0, 1.15, 0]);
  put(halo, ring(1.75, 0.2, 90), k.gold);
  put(halo, ring(1.75, 0.07, 90), k.lamp, [0, 0, 0.17]);
  put(gate, cyl(0.16, 0.42, 0.7), k.gold, [0, 0.5, 0]);
  // A camel that likes the clear side better.
  const fur = k.mat("#d99a52", { roughness: 0.8, clearcoat: 0 });
  const camel = on(-3.4, 1.7, -0.3);
  const cg = group(camel, [0, 0.12, 0], [0, 0, 0], 0.8);
  put(cg, box(1.7, 0.85, 0.8, 0.36), fur, [0, 1.45, 0]);
  put(cg, orb(0.42), fur, [-0.12, 1.95, 0], [0, 0, 0], [1, 0.95, 0.75]);
  for (const x of [-0.6, 0.6]) for (const z of [-0.22, 0.22]) put(cg, pill(0.11, 0.85), fur, [x, 0.6, z]);
  const neck = group(cg, [0.78, 1.6, 0]);
  put(neck, tube([[0, 0, 0], [0.4, -0.02, 0], [0.62, 0.5, 0], [0.66, 0.95, 0]], 0.17, 30), fur);
  put(neck, orb(0.17, 18), fur, [0.66, 0.95, 0]);
  const face = group(neck, [0.74, 1.05, 0]);
  put(face, box(0.66, 0.4, 0.4, 0.17), fur, [0.16, 0, 0]);
  for (const s of [-1, 1]) {
    put(face, orb(0.05, 12), k.black, [0.18, 0.12, s * 0.2]);
    put(face, cyl(0.17, 0.17, 0.1, 24), k.red, [-0.08, 0.08, s * 0.24], [Math.PI / 2, 0, 0]);
  }
  put(face, tube([[-0.08, 0.1, -0.26], [-0.08, 0.36, 0], [-0.08, 0.1, 0.26]], 0.045, 24), k.black);
  const height = (i: number, t: number) => {
    const calm = 1.35 + 0.8 * Math.sin(i * 0.5 - t * 3.2);
    if (i >= GATE) return calm;
    const wild = 0.5 + 2.9 * Math.abs(Math.sin(i * 12.9 + Math.floor(t * 11) * 4.7) * Math.cos(i * 3.1 + Math.floor(t * 11)));
    return mix(calm, wild, 0.95);
  };
  const shown = bars.map(() => 1);
  const surf = (t: number) => {
    const c = (Math.max(0, t - 0.5) / 5.2) % 1;
    return { c, i: GATE + 1 + Math.min(1, c / 0.78) * (N - GATE - 3) };
  };
  return {
    back: "#ff7d3b", pitch: 15,
    into: [[-13, 2, 0], [-10.8, 3.4, 0.3], [-8.4, 2.2, 1], [-6, 1.9, 2.8], [-3.2, 1.1, 3.9]],
    seat: [-0.6, 1.05, 4],
    out: [[1.8, 1.1, 4.1], [4.6, 1.2, 3.7], [6.8, 2.8, 2.6], [8.6, 1.5, 1.6], [10.4, 3.2, 0.7], [13, 2, 0]],
    gap: [0, 0],
    run(t) {
      bars.forEach(({ o, a, b }, i) => {
        shown[i] += (height(i, t) - shown[i]) * (i < GATE ? 0.4 : 1);
        const h = shown[i];
        o.scale.y = h;
        o.position.y = 2.55;
        a.position.y = 2.55 + h / 2;
        b.position.y = 2.55 - h / 2;
      });
      halo.scale.setScalar(1 + 0.03 * Math.sin(t * 6));
      ripples.forEach((w, i) => {
        const f = (t * 0.4 + i / 4) % 1;
        w.scale.set(0.3 + f * 1.95, (0.3 + f * 1.95) * 0.62, 1);
        w.visible = f < 0.97;
      });
      palms.forEach(({ crown, leaves }, i) => {
        crown.rotation.set(Math.sin(t * 1.1 + i) * 0.05, Math.sin(t * 0.5) * 0.15, Math.cos(t * 0.9 + i) * 0.05);
        leaves.forEach((l, j) => (l.rotation.z = Math.sin(t * 1.8 + j) * 0.07));
      });
      neck.rotation.z = Math.sin(t * 3.2) * 0.1;
      face.rotation.z = Math.sin(t * 3.2 + 0.6) * 0.14;
      cg.position.y = 0.12 + Math.abs(Math.sin(t * 3.2)) * 0.06;
    },
    // It surfs the clear part of the wave.
    ball(t, at) {
      if (t < 0.5) return;
      const { c, i } = surf(t);
      const wave = new Vector3(X(i), 2.55 + height(i, t) / 2 + 0.12 + B, -0.4);
      const seat = at.clone();
      const back = ramp(c, 0.8, 1);
      const go = ramp(c, 0, 0.12);
      at.lerpVectors(seat, wave, go * (1 - back));
      at.y += arc(go) * 0.9 + arc(back) * 1.4;
    },
  };
};

// ------------------------------------------------------------------ Q-Wordle
/** Two answers at once, until somebody looks. */
const quantum: Build = (k, on) => {
  const S = 1.22;
  const [G, Y, N] = ["#3fd27a", "#ffc91f", "#38445c"];
  const face = (letter: string, l: string, r: string) => k.print(256, 256, (c) => {
    c.fillStyle = l;
    c.fillRect(0, 0, 128, 256);
    c.fillStyle = r;
    c.fillRect(128, 0, 128, 256);
    c.fillStyle = "#ffffff";
    letters(c, 178);
    c.fillText(letter, 128, 140);
  });
  const side = k.mat("#1d2740", { clearcoat: 0.8 });
  const shape = box(S * 0.94, S * 0.94, 0.42, 0.12);
  const top = new PlaneGeometry(S * 0.8, S * 0.8);
  // The colours of a real game: half a tile is a "maybe".
  const rows = ([["VICAR", [[N, G], [N, G], [N, N], [N, Y], [N, G]]], ["VISOR", [[N, G], [N, G], [N, Y], [N, G], [N, G]]], ["VIGOR", [[G, G], [G, G], [G, G], [G, G], [G, G]]]] as const).flatMap(([word, colours], row) =>
    [...word].map((letter, i) => {
      const g = on((i - 2) * S + 0.4, -0.9);
      const o = group(g, [0, 4.35 - row * S, 0]);
      put(o, shape, side);
      put(o, top, face(letter, colours[i][0], colours[i][1]), [0, 0, 0.215]).castShadow = false;
      return { o, y: 4.35 - row * S, d: 0.35 + row * 0.75 + i * 0.13, last: row === 2, i };
    }),
  );
  const foot = on(0.4, -0.9);
  put(foot, box(6.6, 0.5, 1.5, 0.16), k.mat("#5b49f2", { clearcoat: 0.9 }), [0, 0.98, 0]);
  put(foot, box(5.2, 0.76, 1, 0.12), side, [0, 0.38, 0]);
  // Orbits around it all.
  const cloud = group(on(0.4, -0.9), [0, 3.1, 0]);
  const glow = [k.glow("#35c8f5", 1), k.glow("#ff5fa2", 1), k.glow("#ffc93c", 1)];
  const orbits = [0.5, -0.5, 0].map((a, i) => {
    const g = group(cloud);
    g.rotation.set(1.25, 0, a, "ZXY");
    put(g, ring(4.4, 0.022, 140), glow[i]).castShadow = false;
    const e = put(g, orb(0.17, 18), glow[i]);
    return { g, e, i };
  });
  // The ball's other self.
  const ghost = group(on(0, 0));
  const veil = k.mat("#9fe6ff", { transparent: true, opacity: 0.38, emissive: "#1a86c8", emissiveIntensity: 0.6, roughness: 0.1 });
  put(ghost, orb(B), veil).castShadow = false;
  for (const a of [0, 1, 2]) put(ghost, ring(B, 0.014, 50), glow[0], [0, 0, 0], [a * 1.05, a * 0.8, 0]).castShadow = false;
  const LAP = 5;
  const PAD: Three = [0.4, 1.05, 2.3];
  const pad = on(PAD[0], PAD[2]);
  put(pad, cyl(0.95, 1.1, 0.42, 6), k.mat("#5b49f2", { clearcoat: 0.9 }), [0, 0.21, 0]);
  const flash = put(pad, ring(1, 0.028, 80), k.light, [0, 0.45, 0], [Math.PI / 2, 0, 0]);
  flash.castShadow = false;
  /** Both ways round at the same time; s picks which. */
  const way = (t: number, s: number, at: Vector3) => {
    const c = (Math.max(0, t) / LAP) % 1;
    const f = clamp01((c - 0.16) / 0.72);
    const a = f * Math.PI * 2;
    const wide = Math.sin(a / 2) ** 0.8;
    return at.set(PAD[0] + s * Math.sin(a / 2) * 4.3 * (0.4 + 0.6 * wide) * Math.cos(a / 4 - 0.4), PAD[1] + Math.sin(a / 2) * 4.7 + Math.abs(Math.sin(a * 1.5)) * 0.3, PAD[2] - wide * 0.7);
  };
  const v = new Vector3();
  return {
    back: "#121a33", rail: k.mat("#8fe3ff", { metalness: 0.4, roughness: 0.25 }), pitch: 11,
    into: [[-13, 2, 0], [-10.8, 1.4, 0.5], [-9, 3.4, 1], [-7, 3.8, 1.6], [-4.8, 1.8, 2.2], [-2, 1.1, 2.4]],
    seat: PAD,
    out: [[2.8, 1.05, 2.5], [5.4, 1.2, 2], [7.8, 1.4, 1.2], [10, 2.2, 0.5], [11.8, 3.6, 0.1], [13, 4.6, 0]],
    gap: [0.9, 0.9],
    run(t) {
      rows.forEach(({ o, y, d, last, i }) => {
        const f = clamp01((t - d) / 0.55);
        o.rotation.y = Math.PI * (1 - spring(f));
        // The answer does a little wave.
        const c = (t - 4) % 4;
        o.position.y = y + (last && t > 4 ? arc(clamp01(c * 1.6 - i * 0.14)) * 0.34 : 0);
      });
      orbits.forEach(({ g, e, i }) => {
        const a = t * (1.1 + i * 0.35) + i * 2;
        e.position.set(Math.cos(a) * 4.4, Math.sin(a) * 4.4, 0);
        g.rotation.y = Math.sin(t * 0.3 + i) * 0.12;
      });
      const c = (Math.max(0, t) / LAP) % 1;
      ghost.position.copy(way(t, -1, v));
      ghost.rotation.set(t * 2, t * 1.4, 0);
      pop(ghost, ramp(c, 0.16, 0.24) - ramp(c, 0.84, 0.89));
      const f = clamp01((c - 0.87) / 0.13);
      flash.visible = f > 0 && f < 1;
      flash.scale.setScalar(0.6 + f * 2.6);
    },
    ball: (t, at) => void way(t, 1, at),
  };
};

// ------------------------------------------------------------------ no machine
const poster: Build = (k, on, img) => {
  const g = on(0.3, -0.8);
  const board = group(g, [0, 3.2, 0]);
  const screen = k.mat("#ffffff");
  put(board, box(7, 4.6, 0.3, 0.2), k.black);
  put(board, new PlaneGeometry(6.6, 4.2), screen, [0, 0, 0.16]);
  for (const s of [-1, 1]) put(g, cyl(0.12, 0.16, 1.3), k.black, [s * 2.3, 0.55, 0]);
  if (img) {
    const full = new Image();
    full.src = img.currentSrc || img.src;
    void full.decode().then(() => {
      const map = new Texture(full);
      map.colorSpace = SRGBColorSpace;
      const [ratio, want] = [full.naturalWidth / full.naturalHeight, 6.6 / 4.2];
      if (ratio > want) (map.repeat.x = want / ratio), (map.offset.x = (1 - map.repeat.x) / 2);
      else (map.repeat.y = ratio / want), (map.offset.y = (1 - map.repeat.y) / 2);
      map.needsUpdate = true;
      screen.map = map;
      screen.needsUpdate = true;
    }, () => {});
  }
  return {
    back: "#0a8a4d", pitch: 12,
    into: [[-13, 2, 0], [-10, 3.2, 0.6], [-7, 1.4, 1.6]],
    seat: [-2.6, 1.1, 2.4],
    out: [[1, 1.1, 2.8], [4.5, 1.2, 2.4], ...loop(8.2, 1.2, 1.9, 1.4).slice(1), [11, 1.8, 0.3], [13, 2, 0]],
    gap: [0, 0],
    run: (t) => void (board.rotation.y = Math.sin(t * 0.8) * 0.08),
  };
};

export const MACHINES: Record<string, Build> = { voice, team, market, post, alps, town, site, juggler, oasis, quantum };
export { poster };

