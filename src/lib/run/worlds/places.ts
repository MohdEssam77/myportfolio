// The stops on the planet, one per job. The name of a place is the `scene` of
// a job in src/config/index.ts; a job without one gets a clubhouse.
import { DoubleSide, InstancedMesh, Matrix4, PlaneGeometry, Shape, type Group, type Mesh } from "three";
import {
  box, clamp01, cyl, extrude, group, lathe, letters, mix, orb, outline, pill, put, ramp, ring, robot, slab, spring,
  tree, type Kit, type Three,
} from "./kit";

/** Puts a group on the ground: a along the path, b towards the viewer. */
export type On = (a: number, b: number, turn?: number, scale?: number) => Group;
export type Place = (k: Kit, on: On, label: string) => (t: number, open: number) => void;

const sign = (k: Kit, on: On, label: string, a: number, b: number) => {
  const g = on(a, b, 0.1);
  const w = Math.min(3.4, 0.7 + label.length * 0.3);
  for (const s of [-1, 1]) put(g, cyl(0.05, 0.05, 1, 12), k.silver, [s * w * 0.36, 0.45, 0]);
  put(g, box(w, 0.72, 0.14, 0.07), k.black, [0, 1.05, 0]);
  const px = Math.round(w * 200);
  put(g, new PlaneGeometry(w - 0.12, 0.6), k.print(px, 120, (c, W, H) => {
    c.fillStyle = "#ffc93c";
    c.fillRect(0, 0, W, H);
    c.fillStyle = "#0e1411";
    letters(c, Math.min(84, (W * 1.35) / Math.max(3, label.length)));
    c.fillText(label, W / 2, H / 2 + 5);
  }), [0, 1.05, 0.075]);
};
const puffs = (k: Kit, g: Group, at: Three) => {
  const all = Array.from({ length: 5 }, () => put(g, orb(0.2, 16), k.white, at));
  all.forEach((p) => (p.castShadow = false));
  return (t: number) =>
    all.forEach((p, i) => {
      const f = (t * 0.32 + i / 5) % 1;
      p.position.set(at[0] + Math.sin(f * 5 + i) * 0.12 + f * 0.5, at[1] + f * 2, at[2]);
      p.scale.setScalar(Math.max(0.001, Math.sin(f * Math.PI) * (0.6 + f)));
    });
};

/** A screen on top, services in the middle, servers below: the full stack. */
const office: Place = (k, on, label) => {
  const base = on(0, -2.7);
  put(base, box(4.4, 1.2, 2.2, 0.12), k.black, [0, 0.55, 0]);
  const lights = Array.from({ length: 21 }, (_, i) => put(base, slab(0.3, 0.07, 0.03), i % 4 ? k.lamp : k.light, [-1.75 + (i % 7) * 0.58, 0.32 + Math.floor(i / 7) * 0.27, 1.11]));
  const mid = on(0, -2.7);
  put(mid, box(3.7, 1.15, 1.9, 0.14), k.white, [0, 1.78, 0]);
  for (let i = 0; i < 4; i++) put(mid, box(0.56, 0.62, 0.06, 0.05), i === 2 ? k.lamp : k.pane, [-1.35 + i * 0.66, 1.8, 0.95]);
  const wheel = (R: number, teeth: number) => {
    const s = new Shape();
    for (let i = 0; i <= teeth * 4; i++) {
      const a = (i / (teeth * 4)) * Math.PI * 2;
      const r = i % 4 < 2 ? R : R * 0.8;
      if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.moveTo(r, 0);
    }
    const hole = new Shape();
    hole.absarc(0, 0, R * 0.32, 0, Math.PI * 2);
    s.holes.push(hole);
    return extrude(s, 0.12, 0.02);
  };
  const gears = ([[1.2, 1.78, 0.5, 10], [1.95, 2.24, 0.42, 8], [1.86, 1.22, 0.34, 7]] as const).map(([x, y, R, n], i) => ({
    mesh: put(mid, wheel(R, n), i === 1 ? k.silver : k.gold, [x, y, 1.0]),
    speed: (i ? -1 : 1) / R,
  }));
  const top = on(0, -2.7);
  const screen = group(top, [0, 3.95, 0], [-0.08, 0, 0]);
  put(top, cyl(0.16, 0.22, 0.6), k.silver, [0, 2.55, 0]);
  put(screen, box(4.5, 2.6, 0.2, 0.12), k.black);
  put(screen, box(4.26, 0.32, 0.06, 0.03), k.green, [0, 1.08, 0.1]);
  [k.red, k.yellow, k.white].forEach((m, i) => put(screen, orb(0.07, 14), m, [-1.95 + i * 0.22, 1.08, 0.13]));
  put(screen, box(1.1, 1.72, 0.06, 0.05), k.white, [-1.5, -0.08, 0.1]);
  for (let i = 0; i < 4; i++) put(screen, box(0.8, 0.13, 0.05, 0.03), i ? k.grey : k.yellow, [-1.5, 0.5 - i * 0.34, 0.14]);
  const chart = Array.from({ length: 6 }, (_, i) => put(screen, box(0.3, 1, 0.08, 0.04), i === 4 ? k.lamp : k.leaf, [-0.55 + i * 0.44, 0, 0.12]));
  // Automation: parcels come in black and leave gold.
  const belt = Array.from({ length: 7 }, (_, i) => {
    const g = on((i - 3) * 0.92, 2.1);
    put(g, box(0.9, 0.16, 0.95, 0.06), k.black, [0, 0.42, 0]);
    put(g, cyl(0.06, 0.06, 0.4, 10), k.silver, [0, 0.2, 0.3]);
    put(g, cyl(0.06, 0.06, 0.4, 10), k.silver, [0, 0.2, -0.3]);
    return g;
  });
  const gate = on(1.84, 2.1);
  put(gate, box(1.15, 1.3, 1.25, 0.16), k.green, [0, 1.05, 0]);
  put(gate, box(1.2, 0.56, 0.8, 0.05), k.black, [0, 0.83, 0]);
  const bulb = put(gate, orb(0.13, 16), k.lamp, [0, 1.78, 0]);
  const parcels = belt.slice(0, 6).map((g, i) => [put(g, box(0.5, 0.46, 0.5, 0.06), k.white, [0, 0.74, 0]), put(g, box(0.5, 0.46, 0.5, 0.06), k.gold, [0, 0.74, 0]), i] as const);
  sign(k, on, label, -3.6, -1.7);
  tree(on(3.7, -2.2), k, [0, 0, 0], 1.35);
  tree(on(4.5, -1.6), k, [0, 0, 0], 0.95);
  return (t) => {
    lights.forEach((l, i) => (l.visible = Math.sin(t * 5 + i * 2.4) > -0.55));
    gears.forEach(({ mesh, speed }) => (mesh.rotation.z = t * speed * 0.55));
    screen.position.y = 3.95 + Math.sin(t * 1.3) * 0.05;
    chart.forEach((b, i) => {
      const h = 0.45 + 0.17 * i + 0.28 * Math.sin(t * 1.6 + i * 1.1);
      b.scale.y = Math.max(0.08, h);
      b.position.y = -0.92 + Math.max(0.08, h) / 2;
    });
    const f = (t * 0.55) % 1;
    parcels.forEach(([raw, done, i]) => {
      raw.position.x = done.position.x = f * 0.92;
      const x = i - 3 + f;
      raw.visible = x < 2;
      done.visible = x >= 2;
    });
    bulb.scale.setScalar(1 + 0.35 * Math.max(0, Math.sin(t * 3.45)));
  };
};

/** Saar la carte. */
const restaurant: Place = (k, on, label) => {
  const house = on(0.6, -2.8);
  put(house, box(4, 2.3, 2.3, 0.12), k.white, [0, 1.1, 0]);
  put(house, box(4.3, 0.2, 2.6, 0.08), k.deep, [0, 2.3, 0]);
  put(house, box(3.5, 0.9, 1.8, 0.1), k.white, [0, 2.8, -0.1]);
  put(house, box(3.8, 0.18, 2.1, 0.08), k.deep, [0, 3.3, -0.1]);
  for (const x of [-1.2, 0, 1.2]) put(house, box(0.6, 0.5, 0.06, 0.05), k.lamp, [x, 2.82, 0.82]);
  put(house, box(0.9, 1.6, 0.1, 0.05), k.deep, [-1.3, 0.78, 1.15]);
  put(house, orb(0.06, 12), k.gold, [-1, 0.8, 1.23]);
  put(house, box(1.9, 0.95, 0.08, 0.06), k.lamp, [0.65, 1.05, 1.15]);
  for (const x of [0.02, 0.65, 1.28]) put(house, slab(0.05, 0.95, 0.06), k.white, [x, 1.05, 1.18]);
  for (let i = 0; i < 9; i++) put(house, box(0.47, 0.09, 1, 0.04), i % 2 ? k.white : k.green, [-1.88 + i * 0.47, 1.88, 1.5], [0.42, 0, 0]);
  put(house, box(0.5, 1.1, 0.5, 0.06), k.wood, [1.2, 3.75, -0.4]);
  const smoke = puffs(k, house, [1.2, 4.4, -0.4]);
  const table = (a: number, b: number, colour: typeof k.green) => {
    const g = on(a, b, a);
    put(g, cyl(0.62, 0.62, 0.08), k.white, [0, 0.8, 0]);
    put(g, cyl(0.06, 0.06, 2.4, 12), k.silver, [0, 1.2, 0]);
    put(g, cyl(0.32, 0.36, 0.07), k.black, [0, 0.03, 0]);
    const top = group(g, [0, 2.15, 0]);
    put(top, lathe([[0, 0.5], [0.5, 0.36], [1.08, 0], [1.02, -0.02], [0.5, 0.31], [0, 0.44]], 8), colour);
    put(top, orb(0.07, 12), k.gold, [0, 0.52, 0]);
    for (const s of [-1, 1]) {
      put(g, cyl(0.24, 0.24, 0.07, 24), k.wood, [s * 0.95, 0.48, 0]);
      put(g, cyl(0.04, 0.12, 0.46, 12), k.black, [s * 0.95, 0.23, 0]);
      put(g, cyl(0.19, 0.13, 0.04, 24), k.silver, [s * 0.3, 0.86, 0.15]);
    }
    return top;
  };
  const shades = [table(-3, -2, k.yellow), table(3.9, -1.8, k.green), table(2.5, 2.3, k.yellow)];
  // The chef's surprise, on a table of its own.
  const stand = on(-1.7, 2.2);
  put(stand, lathe([[0, 0.7], [1.15, 0.7], [1.2, 0.66], [1.24, 0.02], [0, 0.02]], 40), k.white);
  put(stand, lathe([[0, 0.72], [0.85, 0.72], [1, 0.8], [1.02, 0.78], [0.86, 0.69], [0, 0.69]], 48), k.silver);
  const lid = group(stand, [-0.86, 0.8, 0]);
  put(lid, lathe([[0, 0.92], [0.4, 0.84], [0.72, 0.56], [0.86, 0.12], [0.92, 0], [0.88, 0], [0.7, 0.5], [0.4, 0.78], [0, 0.86]], 48), k.silver, [0.86, 0, 0]);
  put(lid, orb(0.12, 18), k.gold, [0.86, 1, 0]);
  const dish = group(stand, [0, 0.76, 0]);
  put(dish, lathe([[0, 0.34], [0.32, 0.31], [0.52, 0.16], [0.54, 0.06], [0, 0.06]], 32), k.yellow, [0, 0.3, 0]);
  put(dish, cyl(0.58, 0.58, 0.08, 9), k.leaf, [0, 0.3, 0], [0.04, 0, 0.03]);
  put(dish, cyl(0.54, 0.52, 0.13), k.wood, [0, 0.2, 0]);
  put(dish, cyl(0.56, 0.56, 0.05), k.red, [0, 0.12, 0]);
  put(dish, cyl(0.52, 0.46, 0.13), k.yellow, [0, 0.05, 0]);
  const steam = puffs(k, stand, [0, 1.4, 0]);
  const waiter = robot(k, k.white, "happy");
  const walk = on(0, -1.35, 0, 0.62);
  walk.add(waiter.g);
  put(waiter.g, box(0.34, 0.16, 0.12, 0.05), k.red, [0, 1.3, 0.42]);
  put(waiter.arms[1], cyl(0.42, 0.42, 0.05), k.silver, [0.34, 0.06, 0.42]);
  put(waiter.arms[1], lathe([[0, 0.3], [0.2, 0.22], [0.26, 0], [0, 0]], 28), k.gold, [0.34, 0.09, 0.42]);
  sign(k, on, label, -3.9, 1.4);
  return (t) => {
    smoke(t);
    steam(t * 1.3);
    shades.forEach((s, i) => (s.rotation.z = Math.sin(t * 1.4 + i * 2) * 0.05));
    lid.rotation.z = 1.15 * (ramp(t % 6, 1, 1.6) - ramp(t % 6, 5, 5.5));
    dish.rotation.y = t * 0.8;
    dish.position.y = 0.76 + 0.22 * (ramp(t % 6, 1.2, 1.9) - ramp(t % 6, 4.6, 5.2));
    const x = Math.sin(t * 0.7);
    waiter.g.position.set(x * 3.6, Math.abs(Math.sin(t * 6)) * 0.1, 0);
    waiter.g.rotation.set(0, Math.cos(t * 0.7) * 1.1, Math.sin(t * 6) * 0.06);
  };
};

/** SaarValley. */
const farm: Place = (k, on, label) => {
  const barn = on(-0.4, -2.9, 0.15);
  put(barn, box(2.9, 1.9, 2.5, 0.06), k.red, [0, 0.92, 0]);
  const gable = outline([[-1.45, 0], [1.45, 0], [0.98, 0.95], [0, 1.4], [-0.98, 0.95]]);
  put(barn, extrude(gable, 2.42, 0.02), k.red, [0, 1.84, -1.21]);
  const roof: [number, number, number, number][] = [[-1.28, 2.36, 1.15, 1.1], [1.28, 2.36, 1.15, -1.1], [-0.52, 3.08, 1.22, 0.43], [0.52, 3.08, 1.22, -0.43]];
  roof.forEach(([x, y, w, a]) => put(barn, box(w, 0.12, 2.9, 0.04), k.white, [x, y, 0], [0, 0, a]));
  put(barn, box(1.3, 1.4, 0.08, 0.03), k.white, [0, 0.75, 1.25]);
  put(barn, box(1.14, 1.24, 0.1, 0.02), k.red, [0, 0.75, 1.26]);
  for (const s of [-1, 1]) put(barn, slab(0.1, 1.6, 0.05), k.white, [0, 0.75, 1.32], [0, 0, s * 0.75]);
  put(barn, box(0.6, 0.55, 0.08, 0.04), k.lamp, [0, 2.3, 1.24]);
  for (const [a, h] of [[1.75, 3], [2.75, 2.3]] as const) {
    const silo = on(a, -3.1);
    put(silo, cyl(0.52, 0.52, h), k.silver, [0, h / 2, 0]);
    put(silo, orb(0.52), k.deep, [0, h, 0], [0, 0, 0], [1, 0.7, 1]);
    for (let y = 0.5; y < h; y += 0.6) put(silo, ring(0.52, 0.025, 40), k.grey, [0, y, 0], [Math.PI / 2, 0, 0]);
  }
  const mill = on(-3.5, -2.5, 0.2);
  put(mill, cyl(0.09, 0.3, 3.8, 20), k.white, [0, 1.9, 0]);
  const rotor = group(mill, [0, 3.8, 0.28]);
  put(rotor, orb(0.16, 18), k.gold);
  for (let i = 0; i < 6; i++) {
    const blade = group(rotor, [0, 0, 0], [0, 0, (i / 6) * Math.PI * 2]);
    put(blade, box(0.34, 1.35, 0.05, 0.02), i % 2 ? k.white : k.yellow, [0, 0.86, 0], [0, 0.4, 0]);
  }
  // The field: rows that grow, get cut and grow again as the tractor passes.
  const rows = Array.from({ length: 11 }, (_, i) => {
    const g = on((i - 5) * 0.55, 2.75);
    put(g, box(0.36, 0.12, 2, 0.05), k.wood, [0, 0.03, 0]);
    const crop = group(g, [0, 0.07, 0]);
    const stalks = new InstancedMesh(lathe([[0, 0], [0.05, 0], [0.04, 0.34], [0.1, 0.42], [0.09, 0.66], [0, 0.78]], 8), k.yellow, 14);
    const m = new Matrix4();
    for (let j = 0; j < 14; j++) stalks.setMatrixAt(j, m.makeRotationZ((((j * 37) % 7) - 3) * 0.05).setPosition(((j % 2) - 0.5) * 0.17, 0, -0.9 + j * 0.138));
    stalks.castShadow = stalks.receiveShadow = true;
    crop.add(stalks);
    return { crop, a: (i - 5) * 0.55 };
  });
  const haul = on(0, 2.75);
  const tractor = group(haul, [0, 0, 0], [0, 0, 0], 0.86);
  put(tractor, box(1.15, 0.5, 0.66, 0.12), k.green, [0.42, 0.78, 0]);
  put(tractor, box(0.74, 0.35, 0.8, 0.1), k.green, [-0.4, 0.72, 0]);
  put(tractor, box(0.7, 0.72, 0.7, 0.08), k.glass, [-0.4, 1.25, 0]);
  put(tractor, box(0.86, 0.1, 0.86, 0.04), k.yellow, [-0.4, 1.66, 0]);
  for (const [x, z] of [[-0.72, 0.32], [-0.08, 0.32], [-0.72, -0.32], [-0.08, -0.32]]) put(tractor, slab(0.05, 0.74, 0.05), k.black, [x, 1.26, z]);
  put(tractor, cyl(0.045, 0.045, 0.5, 10), k.black, [0.65, 1.2, 0.18]);
  put(tractor, orb(0.07, 12), k.lamp, [1, 0.82, 0.2]);
  put(tractor, orb(0.07, 12), k.lamp, [1, 0.82, -0.2]);
  const wheels: Mesh[] = [];
  for (const s of [-1, 1])
    for (const [x, r] of [[-0.45, 0.5], [0.68, 0.32]]) {
      const w = put(tractor, cyl(r, r, 0.24, 14), k.black, [x, r, s * 0.48], [Math.PI / 2, 0, 0]);
      put(w, cyl(r * 0.55, r * 0.55, 0.26, 20), k.yellow);
      put(w, slab(r * 0.9, 0.27, 0.08), k.white);
      wheels.push(w);
    }
  const cow = (a: number, b: number, turn: number) => {
    const g = on(a, b, turn, 0.8);
    put(g, box(1.15, 0.7, 0.62, 0.22), k.white, [0, 0.8, 0]);
    put(g, orb(0.24, 18), k.black, [-0.2, 0.95, 0.2], [0, 0, 0], [1, 0.8, 0.6]);
    put(g, orb(0.2, 18), k.black, [0.28, 0.72, 0.24], [0, 0, 0], [1, 0.9, 0.4]);
    for (const x of [-0.36, 0.36]) for (const z of [-0.18, 0.18]) put(g, pill(0.08, 0.36), k.black, [x, 0.26, z]);
    const head = group(g, [0.62, 1.05, 0]);
    put(head, box(0.44, 0.44, 0.44, 0.14), k.white, [0.12, 0, 0]);
    put(head, box(0.2, 0.25, 0.36, 0.09), k.pink, [0.36, -0.08, 0]);
    for (const s of [-1, 1]) {
      put(head, orb(0.035, 10), k.black, [0.3, 0.1, s * 0.16]);
      put(head, orb(0.11, 12), k.black, [0.02, 0.14, s * 0.27], [0, 0, 0], [0.5, 0.6, 1]);
    }
    return head;
  };
  const heads = [cow(-2.2, -1.5, -0.4), cow(3.4, -1.7, 3.6), cow(2.2, -1.9, 0.2)];
  for (const [a, b, turn] of [[-4.2, -1.1, 0.5], [-4.3, 1.5, 0.3]] as const) {
    const g = on(a, b, turn);
    put(g, cyl(0.42, 0.42, 0.75, 28), k.gold, [0, 0.42, 0], [Math.PI / 2, 0, 0]);
  }
  sign(k, on, label, 3.9, 0.5);
  tree(on(4.2, -2.7), k, [0, 0, 0], 1.4);
  let phase = 0;
  return (t, open) => {
    rotor.rotation.z = -t * 1.5;
    phase = t * 0.28;
    // There and back again; the crop behind it is short and grows back.
    const f = phase % 2;
    const x = f < 1 ? mix(-3.4, 3.4, f) : mix(3.4, -3.4, f - 1);
    tractor.position.set(x, 0.16 + Math.abs(Math.sin(t * 11)) * 0.03 - (x * x) / 18, 0);
    tractor.rotation.set(0, f < 1 ? 0 : Math.PI, 0);
    const near = f < 0.06 ? f / 0.06 : f > 1 && f < 1.06 ? (f - 1) / 0.06 : 1;
    tractor.scale.setScalar(0.86 * Math.max(0.02, near));
    wheels.forEach((w) => (w.rotation.y = -t * 5));
    rows.forEach(({ crop, a }) => {
      const at = (a + 3.4) / 6.8;
      const since = f < 1 ? (f > at ? f - at : f + at) : f - 1 > 1 - at ? f - 1 - (1 - at) : f - at;
      const h = 0.12 + 0.76 * spring(clamp01(since * 1.6 - 0.1));
      crop.scale.set(1, h * Math.min(1, open * 2), 1);
    });
    heads.forEach((h, i) => (h.rotation.z = -0.5 * ramp(Math.sin(t * 0.9 + i * 2.1), 0, 0.6) + Math.sin(t * 5 + i) * 0.03));
  };
};

const clubhouse: Place = (k, on, label) => {
  const house = on(0, -2.7);
  put(house, box(3.8, 1.9, 2.2, 0.12), k.white, [0, 0.9, 0]);
  put(house, extrude(outline([[-2.2, 0], [2.2, 0], [0, 1.4]]), 2.4, 0.05), k.deep, [0, 1.85, -1.2]);
  put(house, box(0.9, 1.4, 0.1, 0.05), k.green, [0, 0.7, 1.1]);
  for (const s of [-1, 1]) put(house, box(0.8, 0.7, 0.08, 0.05), k.lamp, [s * 1.2, 1, 1.1]);
  const pole = on(-2.9, -1.8);
  put(pole, cyl(0.05, 0.06, 4.2, 12), k.silver, [0, 2.1, 0]);
  put(pole, orb(0.12, 16), k.gold, [0, 4.25, 0]);
  const flag = put(pole, new PlaneGeometry(1.9, 1.1, 16, 1), k.mat("#ffbf1f", { side: DoubleSide }), [0.98, 3.55, 0]);
  const rest = flag.geometry.attributes.position.clone();
  sign(k, on, label, 2.9, -1.4);
  tree(on(3.6, -2.5), k, [0, 0, 0], 1.4);
  tree(on(-4, -2.3), k, [0, 0, 0], 1.1);
  return (t) => {
    const p = flag.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(rest.getX(i) * 3.2 - t * 5) * 0.12 * (rest.getX(i) + 0.95));
    p.needsUpdate = true;
  };
};

export const PLACES: Record<string, Place> = { office, restaurant, farm };
export const fallback = clubhouse;
