// What rises out of the ground for each project. The name of an act is the
// `scene` of a project in src/config/index.ts. Without one, the project's
// picture is put up instead, so new projects work without any 3D.
import {
  BufferGeometry,

  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Object3D,

  SRGBColorSpace,
  Texture,
  Vector3,
  type Mesh,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PlaneGeometry, CircleGeometry } from "three";
import {
  add, arc, box, clamp01, curve, cyl, extrude, group, lathe, letters, mix, orb, outline, pill, put, ramp, random, ring,
  robot, slab, spring, tree, tube, type Kit, type Three,
} from "./kit";

export interface Act {
  group: Group;
  /** Colour of the stage it stands on. */
  ground: string;
  /** Where the ball comes to rest: x, y (up), z (towards the viewer). */
  seat: Three;
  /** @param t seconds since it opened  @param open 0 closed, 1 open */
  update?: (t: number, open: number) => void;
  /** The ball joins in: moves `at` from its seat. */
  ball?: (t: number, at: Vector3) => void;
  /** Seconds between waves it sends through the ground. */
  pulse?: number;
}

const PAPER = "#efebdd";
const INK = "#18201b";
const SAND = "#ffb923";

const mic = (k: Kit): Act => {
  const g = new Group();
  put(g, lathe([[0, 0], [0.98, 0], [1.05, 0.03], [1.05, 0.12], [0.98, 0.18], [0.34, 0.24], [0.15, 0.36], [0.12, 0.6], [0.12, 1.1], [0, 1.1]]), k.gold);
  const tilt = group(g, [0, 1, 0], [0.12, 0, -0.18]);
  put(tilt, lathe([[0, 0], [0.32, 0], [0.37, 0.05], [0.39, 0.14], [0.54, 1.8], [0.56, 1.87], [0, 1.87]]), k.white);
  put(tilt, ring(0.55, 0.045), k.gold, [0, 1.8, 0], [Math.PI / 2, 0, 0]);
  put(tilt, box(0.2, 0.4, 0.12, 0.05), k.green, [0, 1.22, 0.48], [-0.09, 0, 0]);
  const head = group(tilt, [0, 2.5, 0]);
  put(head, orb(0.79), k.black);
  const wires: BufferGeometry[] = [];
  for (const s of [-1, 1])
    for (let i = 0; i < 20; i++)
      wires.push(tube(Array.from({ length: 13 }, (_, j): Three => {
        const v = (j / 12) * Math.PI * 0.94 + 0.09;
        const a = (i / 20) * Math.PI * 2 + ((s * j) / 12) * 2.6;
        return [0.84 * Math.sin(v) * Math.cos(a), 0.84 * Math.cos(v), 0.84 * Math.sin(v) * Math.sin(a)];
      }), 0.018, 34, false, 5));
  put(head, mergeGeometries(wires), k.gold);
  put(head, lathe([[0.83, -0.12], [0.9, -0.12], [0.92, -0.08], [0.92, 0.08], [0.9, 0.12], [0.83, 0.12]]), k.gold);
  return {
    group: g, ground: INK, seat: [-2.3, 0, 1.5], pulse: 0.95,
    update: (t) => {
      const beat = Math.exp(-((t % 0.95) * 5));
      head.scale.setScalar(1 + beat * 0.07);
      tilt.rotation.z = -0.18 + Math.sin(t * 1.7) * 0.07;
      tilt.rotation.x = 0.12 + Math.cos(t * 1.3) * 0.05;
    },
    ball: (t, at) => void (at.y += arc((t % 0.95) / 0.95) * 0.5),
  };
};

const agents = (k: Kit): Act => {
  const g = new Group();
  const team = ([["dots", k.green, -2.15, 0.1, 0.5], ["prompt", k.yellow, 0, -1.35, 0], ["happy", k.white, 2.15, 0.1, -0.5]] as const).map(([face, body, x, z, turn]) => {
    const r = robot(k, body, face);
    add(g, r.g, [x, 0, z], [0, turn, 0]);
    return { ...r, x, z };
  });
  const [plan, build, review] = team;
  const pencil = group(plan.arms[0], [-0.24, -0.1, 0.5], [0.1, 0, 0.3]);
  put(pencil, cyl(0.09, 0.09, 1, 6), k.yellow, [0, 0.2, 0]);
  put(pencil, cyl(0.09, 0.01, 0.24, 6), k.white, [0, -0.42, 0]);
  put(pencil, cyl(0.09, 0.09, 0.2, 12), k.red, [0, 0.8, 0]);
  const wrench = group(build.arms[1], [0.24, -0.1, 0.5], [0, 0, -0.25]);
  put(wrench, box(0.16, 0.9, 0.09, 0.04), k.silver, [0, 0.1, 0]);
  put(wrench, new CrescentGeometry(), k.silver, [0, 0.66, 0]);
  const lens = group(review.arms[1], [0.24, -0.1, 0.5], [0, 0, -0.2]);
  put(lens, pill(0.06, 0.4), k.black, [0, 0.05, 0]);
  put(lens, ring(0.32, 0.055), k.gold, [0, 0.64, 0]);
  put(lens, cyl(0.3, 0.3, 0.02), k.glass, [0, 0.64, 0], [Math.PI / 2, 0, 0]);
  const BEAT = 0.78;
  const top = 3.05;
  return {
    group: g, ground: PAPER, seat: [0, 0, 1.7],
    update: (t) =>
      team.forEach((r, i) => {
        // The one about to receive looks up, then nods the ball on.
        const turn = (t / BEAT) % 3;
        const hit = Math.exp(-(((turn - i + 3) % 3) * 6));
        r.head.position.y = 1.98 - hit * 0.24;
        r.head.rotation.x = -0.1 + hit * 0.3;
        r.g.position.y = Math.max(0, Math.sin(((turn - i + 3) % 3) * 4)) * hit * 0.3;
        r.arms.forEach((a, j) => (a.rotation.x = -0.35 * Math.abs(Math.sin(t * 2.2 + i * 2 + j * 1.6))));
      }),
    ball: (t, at) => {
      const i = Math.floor(t / BEAT);
      const f = t / BEAT - i;
      const [a, b] = [team[i % 3], team[(i + 1) % 3]];
      at.set(mix(a.x, b.x, f), top - 0.1 + arc(f) * 1.5, mix(a.z, b.z, f) + 0.1);
    },
  };
};

/** The open jaw of a spanner. */
class CrescentGeometry extends BufferGeometry {
  constructor() {
    super();
    const pts: [number, number][] = [];
    for (let i = 0; i <= 20; i++) {
      const a = Math.PI * (0.68 + (1.64 * i) / 20);
      pts.push([0.27 * Math.cos(a), 0.27 * Math.sin(a)]);
    }
    pts.push([0.09, 0.02], [-0.09, 0.02]);
    this.copy(extrude(outline(pts), 0.05, 0.02) as unknown as this);
    this.translate(0, 0, -0.03);
  }
}

const ingots = (k: Kit): Act => {
  const g = new Group();
  const shape = box(1, 0.42, 1.9, 0.07);
  const p = shape.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const up = p.getY(i) / 0.42 + 0.5;
    p.setX(i, p.getX(i) * (1 - 0.17 * up));
    p.setZ(i, p.getZ(i) * (1 - 0.09 * up));
  }
  shape.computeVertexNormals();
  const stacks = [2, 1, 3, 4, 6];
  const bars: { mesh: Mesh; y: number; delay: number }[] = [];
  const r = random(7);
  stacks.forEach((n, i) => {
    for (let j = 0; j < n; j++) {
      const y = 0.215 + j * 0.43;
      const mesh = put(g, shape, i === 0 || i === 2 ? k.silver : k.gold, [(i - 2) * 1.2, y, (r() - 0.5) * 0.1 - 0.3], [0, (r() - 0.5) * 0.08, 0]);
      bars.push({ mesh, y, delay: i * 0.13 + j * 0.11 });
    }
  });
  const tops = stacks.map((n, i): Three => [(i - 2) * 1.2, n * 0.43 + 0.55, -0.3]);
  return {
    group: g, ground: INK, seat: [-3.1, 0, 1.6],
    update: (t) =>
      bars.forEach(({ mesh, y, delay }) => {
        const f = clamp01((t - delay) / 0.5);
        mesh.position.y = y + (1 - f * f) * 5;
        mesh.visible = f > 0;
      }),
    // Up the chart, one hop per bar, and back down in one jump.
    ball: (t, at) => {
      const beat = Math.max(0, t - 1.5) / 0.62;
      if (!beat) return;
      const i = Math.floor(beat) % 6;
      const f = beat % 1;
      const start = new Vector3(at.x, at.y, at.z);
      const a = i === 0 ? start : new Vector3(...tops[i - 1]);
      const b = i === 5 ? start : new Vector3(...tops[i]);
      at.lerpVectors(a, b, f);
      at.y += arc(f) * (i === 5 ? 1.6 : 0.8);
    },
  };
};

const nibShape = (off: number) => {
  const [U, V, R] = [20, 50, 0.42];
  const pos: number[] = [];
  const idx: number[] = [];
  const half = (v: number) => (v < 0.62 ? 0.5 * Math.sin((v / 0.62) * Math.PI * 0.5) ** 1.25 + 0.012 : 0.512 - 0.13 * ((v - 0.62) / 0.38) ** 1.4);
  for (let j = 0; j <= V; j++)
    for (let i = 0; i <= U; i++) {
      const v = j / V;
      const a = (((i / U) * 2 - 1) * half(v)) / R;
      pos.push((R + off) * Math.sin(a), v * 2.3, (R + off) * Math.cos(a) - R - 0.1 * (1 - v) ** 2);
    }
  for (let j = 0; j < V; j++)
    for (let i = 0; i < U; i++) {
      const a = j * (U + 1) + i;
      idx.push(a, a + 1, a + U + 1, a + 1, a + U + 2, a + U + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

const pen = (k: Kit): Act => {
  const g = new Group();
  const metal = k.mat("#ffc648", { metalness: 1, roughness: 0.2, side: DoubleSide, clearcoat: 0 });
  const path = curve(Array.from({ length: 121 }, (_, i): Three => {
    const t = i / 120;
    const a = t * Math.PI * 2 * 4.5;
    const f = Math.min(1, t * 6);
    return [-2.7 + t * 4.6 - 0.36 * Math.sin(a) * f, 0.02, 1.5 - 0.5 * (1 - Math.cos(a)) * f * (0.75 + 0.25 * Math.sin(a * 0.31))];
  }));
  const ink = put(g, tube(path, 0.07, 500, false, 8), k.mat("#04130b", { roughness: 0.08, clearcoat: 1 }), [0, 0, 0], [0, 0, 0], [1, 0.6, 1]);
  const count = ink.geometry.index!.count;
  const pivot = group(g);
  const body = group(pivot);
  const y = new Vector3(0.42, 0.8, -0.45).normalize();
  const z = new Vector3(-0.3, 0.55, 0.8);
  z.addScaledVector(y, -z.dot(y)).normalize();
  body.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(y, z), y, z));
  put(body, nibShape(0.012), metal);
  put(body, orb(0.07, 16), k.black, [0, 1.42, 0.018], [0, 0, 0], [1, 1, 0.25]);
  put(body, slab(0.02, 1.3, 0.02), k.black, [0, 0.74, -0.012], [0.02, 0, 0]);
  put(body, lathe([[0, 0.35], [0.09, 0.42], [0.2, 1.1], [0.32, 1.9], [0.36, 2.3], [0, 2.3]], 32), k.black, [0, 0, -0.42]);
  put(body, lathe([[0, 2], [0.44, 2], [0.47, 2.04], [0.47, 2.14], [0.44, 2.18], [0.5, 2.2], [0.56, 3], [0.58, 3.08], [0, 3.08]]), k.green, [0, 0, -0.4]);
  put(body, lathe([[0.5, 3.06], [0.64, 3.06], [0.66, 3.1], [0.66, 3.26], [0.64, 3.3], [0, 3.3]]), k.gold, [0, 0, -0.4]);
  put(body, lathe([[0, 3.28], [0.62, 3.28], [0.64, 4.2], [0.58, 5.1], [0.4, 5.3], [0, 5.36]]), k.green, [0, 0, -0.4]);
  return {
    group: g, ground: PAPER, seat: [2.9, 0, 1.75],
    update: (t) => {
      const c = Math.max(0, t - 0.5) % 6.2;
      const f = clamp01(c / 4.2);
      const lift = ramp(c, 4.2, 4.6) - ramp(c, 5.8, 6.2);
      path.getPointAt(c > 5.2 ? 1 - ramp(c, 5.2, 6.1) : f, pivot.position);
      pivot.position.y += 0.03 + lift * 0.7;
      pivot.rotation.z = Math.sin(c * 6) * 0.04 * (1 - lift);
      const from = c > 5 ? ramp(c, 5, 6.1) : 0;
      const start = Math.floor((from * count) / 48) * 48;
      ink.geometry.setDrawRange(start, Math.floor((f * count) / 48) * 48 - start);
    },
  };
};

const cross = (k: Kit): Act => {
  const g = new Group();
  const [N, s] = [13, 0.4];
  const on = (i: number, j: number) => {
    const [a, b] = [Math.abs(i - 6), Math.abs(j - 6)];
    return (a <= 1 && b <= 4) || (b <= 1 && a <= 4);
  };
  const cells = Array.from({ length: N * N }, (_, n) => [n % N, Math.floor(n / N)]);
  const sets = [false, true].map((white) => {
    const mine = cells.filter(([i, j]) => on(i, j) === white);
    const mesh = new InstancedMesh(box(s * 0.92, 1, s * 0.92, 0.04), white ? k.white : k.red, mine.length);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    g.add(mesh);
    return { mesh, mine, white };
  });
  const lens = group(g);
  put(lens, ring(0.95, 0.1), k.gold);
  put(lens, lathe([[0, -0.07], [0.5, -0.05], [0.9, 0], [0.5, 0.05], [0, 0.07]], 40), k.glass, [0, 0, 0], [Math.PI / 2, 0, 0]);
  const handle = group(lens, [0, 0, 0], [0, 0, 0.7]);
  put(handle, cyl(0.075, 0.075, 0.3), k.gold, [0, -1.14, 0]);
  put(handle, lathe([[0, 0], [0.11, 0.01], [0.17, 0.1], [0.15, 1.2], [0.1, 1.3], [0, 1.3]], 24), k.black, [0, -2.55, 0]);
  const m = new Matrix4();
  return {
    group: g, ground: INK, seat: [-3.3, 0, 1.6],
    update: (t, open) => {
      sets.forEach(({ mesh, mine, white }) => {
        mine.forEach(([i, j], n) => {
          const d = Math.hypot(i - 6, j - 6);
          const wave = Math.sin(t * 2.4 - d * 0.75);
          const h = (white ? 1.15 + wave * 0.2 : 0.32 + wave * 0.12) * spring(clamp01(open * 2.6 - d * 0.16)) + 0.02;
          m.makeScale(1, h, 1).setPosition((i - 6) * s, h / 2, (j - 6) * s);
          mesh.setMatrixAt(n, m);
        });
        mesh.instanceMatrix.needsUpdate = true;
      });
      lens.position.set(Math.cos(t * 0.7) * 1.5 + 0.4, 2.7, Math.sin(t * 0.7) * 1.2 + 0.5);
      lens.rotation.set(-1.05 + Math.sin(t * 0.7) * 0.1, 0.1, 0);
    },
  };
};

const bus = (k: Kit): Act => {
  const g = new Group();
  const R = 2.75;
  const road = k.mat("#1b221e", { roughness: 0.85, clearcoat: 0 });
  put(g, lathe([[R + 0.72, -0.05], [R + 0.7, 0.05], [R - 0.7, 0.05], [R - 0.72, -0.05]], 96), road);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    put(g, slab(0.07, 0.01, 0.4), k.white, [Math.cos(a) * R, 0.06, Math.sin(a) * R], [0, -a, 0]);
  }
  const car = group(g);
  const b = group(car, [0, 0.05, 0], [0, 0, 0], 0.78);
  put(b, box(1.2, 1.16, 3.1, 0.2), k.yellow, [0, 0.94, 0]);
  put(b, box(1.23, 0.5, 2.76, 0.1), k.pane, [0, 1.13, -0.02]);
  put(b, box(1.02, 0.6, 3.14, 0.1), k.pane, [0, 1.1, 0]);
  for (const z of [-0.95, -0.32, 0.32, 0.95]) put(b, box(1.245, 0.5, 0.07, 0.02), k.yellow, [0, 1.13, z]);
  put(b, box(1.215, 0.09, 3.12, 0.03), k.white, [0, 0.64, 0]);
  put(b, box(0.8, 0.14, 1.3, 0.06), k.white, [0, 1.56, -0.3]);
  const wheels: Mesh[] = [];
  for (const s of [-1, 1]) {
    put(b, orb(0.09, 16), k.lamp, [s * 0.4, 0.55, 1.54], [0, 0, 0], [1, 1, 0.5]);
    for (const z of [-0.98, 0.98]) {
      wheels.push(put(b, cyl(0.3, 0.3, 0.2, 28), k.black, [s * 0.54, 0.3, z], [0, 0, Math.PI / 2]));
      put(b, cyl(0.15, 0.15, 0.03, 20), k.silver, [s * 0.645, 0.3, z], [0, 0, Math.PI / 2]);
    }
  }
  const face = k.print(256, 256, (c) => {
    const disc = (r: number, color: string) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(128, 128, r, 0, Math.PI * 2);
      c.fill();
    };
    disc(128, "#ffc21f");
    disc(118, "#00703c");
    disc(94, "#ffc21f");
    c.fillStyle = "#00703c";
    letters(c, 135);
    c.fillText("H", 128, 134);
  });
  const sign = group(g, [-0.55, 0, 0.75], [0, 0.1, 0], 1.05);
  put(sign, cyl(0.045, 0.045, 1.9, 14), k.silver, [0, 0.95, 0]);
  put(sign, cyl(0.24, 0.26, 0.07), k.black, [0, 0.035, 0]);
  put(sign, cyl(0.48, 0.48, 0.07), k.green, [0, 2, 0], [Math.PI / 2, 0, 0]);
  put(sign, new CircleGeometry(0.47, 48), face, [0, 2, 0.04]);
  tree(g, k, [0.5, 0, -0.4], 1.3);
  tree(g, k, [1.05, 0, 0.2], 0.9);
  tree(g, k, [-0.4, 0, -0.85], 0.95);
  const drive = (t: number) => 0.6 - t * 0.85;
  return {
    group: g, ground: PAPER, seat: [0, 0, 3.7],
    update: (t) => {
      const a = drive(t);
      car.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
      car.rotation.set(0, -a + Math.PI, 0);
      b.position.y = 0.05 + Math.abs(Math.sin(t * 9)) * 0.025;
      wheels.forEach((w) => (w.rotation.x = t * 6));
    },
    // On the roof, of course.
    ball: (t, at) => {
      const a = drive(t);
      at.set(Math.cos(a) * R, 1.3 + Math.abs(Math.sin(t * 4.5)) * 0.13, Math.sin(a) * R);
    },
  };
};

const frame = (k: Kit): Act => {
  const g = new Group();
  const [X, Z] = [[-1.8, 0, 1.8], [-1.15, 1.15]];
  const parts: { o: Object3D; y: number; delay: number }[] = [];
  const part = (w: number, h: number, d: number, at: Three, delay: number) =>
    parts.push({ o: put(g, box(w, h, d, 0.03), k.stone, at), y: at[1], delay });
  const line = (x: number, z: number, w: number, d: number) => put(g, slab(w, 0.012, d), k.line, [x, 0.01, z]);
  X.forEach((x) => line(x, 0.2, 0.025, 6));
  Z.forEach((z) => line(0, z, 6.4, 0.025));
  X.forEach((x, i) =>
    Z.forEach((z, j) => {
      part(0.66, 0.16, 0.66, [x, 0.08, z], i * 0.1 + j * 0.05);
      part(0.36, 2, 0.36, [x, 1.1, z], 0.25 + i * 0.13 + j * 0.06);
    }),
  );
  Z.forEach((z, j) => part(4.3, 0.36, 0.34, [0, 2.28, z], 0.95 + j * 0.15));
  X.forEach((x, i) => part(0.3, 0.3, 2, [x, 2.25, 0], 1.25 + i * 0.1));
  part(2.15, 0.14, 2.7, [-1.05, 2.54, 0], 1.65);
  // The detector: a box and a label around whatever it has just recognised.
  const seat: Three = [3, 0, 1.9];
  const marks = ([["Column 0.98", 1.8, 1.05, 1.15, 0.86, 2.15, 0.86], ["Beam 0.96", -0.9, 2.28, 1.15, 1.5, 0.56, 0.56], ["Ball 0.99", seat[0], 0.55, seat[2], 1.35, 1.35, 1.35]] as const).map(([text, x, y, z, w, h, d], n) => {
    const m = group(g, [x, y, z]);
    m.userData.free = true;
    const look = k.glow("#ffc02e", 1.3);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        put(m, slab(0.045, h, 0.045), look, [(a * w) / 2, 0, (b * d) / 2]);
        put(m, slab(w, 0.045, 0.045), look, [0, (a * h) / 2, (b * d) / 2]);
        put(m, slab(0.045, 0.045, d), look, [(a * w) / 2, (b * h) / 2, 0]);
      }
    m.traverse((o) => (o.castShadow = false));
    const tag = k.print(440, 120, (c) => {
      c.fillStyle = "#ffc93c";
      c.fillRect(0, 0, 440, 120);
      c.fillStyle = "#10160f";
      letters(c, 66, 800);
      c.fillText(text, 220, 64);
    });
    put(m, new PlaneGeometry(1.35, 0.37), tag, [-w / 2 + 0.66, h / 2 + 0.2, d / 2 + 0.03]);
    return { m, n };
  });
  return {
    group: g, ground: INK, seat,
    update: (t) => {
      parts.forEach(({ o, y, delay }) => {
        const f = clamp01((t - delay) / 0.45);
        o.position.y = y + (1 - f * f) * 4.5;
        o.visible = f > 0;
      });
      marks.forEach(({ m, n }) => {
        const f = spring(clamp01((t - 2.2 - n * 0.45) / 0.35));
        m.visible = f > 0;
        m.scale.setScalar(Math.max(0.001, mix(1.6, 1, f)) * (1 + Math.sin(t * 3 + n * 2) * 0.012));
      });
    },
  };
};

const windows = (k: Kit): Act => {
  const g = new Group();
  const board = group(g, [0, 1.75, -0.3], [-0.32, 0, 0]);
  const win = (at: Three, turn: number, w: number, h: number, bar: Kit["green"], body: Kit["green"]) => {
    const o = group(board, at, [0, 0, turn]);
    put(o, box(w, h, 0.14, 0.06), body);
    put(o, box(w, 0.36, 0.17, 0.06), bar, [0, h / 2 - 0.18, 0.004]);
    [k.red, k.yellow, k.white].forEach((m, i) => put(o, orb(0.065, 14), m, [-w / 2 + 0.24 + i * 0.21, h / 2 - 0.18, 0.09], [0, 0, 0], [1, 1, 0.5]));
    return o;
  };
  const bars = (o: Object3D, rows: [number, number, number, Kit["green"]][]) => rows.forEach(([x, y, w, m]) => put(o, box(w, 0.12, 0.05, 0.02), m, [x + w / 2, y, 0.08]));
  const a = win([-1.35, 0.75, -0.55], 0.05, 2.8, 1.95, k.green, k.white);
  bars(a, [[-1.15, 0.28, 0.8, k.yellow], [-0.2, 0.28, 1, k.grey], [-1.15, 0, 1.4, k.grey]]);
  const b = win([1.35, 0.5, -0.1], -0.05, 2.6, 2, k.yellow, k.black);
  bars(b, [[-1.05, 0.34, 0.15, k.lamp], [-0.8, 0.34, 1.1, k.light], [-1.05, 0.08, 0.15, k.lamp], [-0.8, 0.08, 0.7, k.light], [-1.05, -0.18, 0.15, k.lamp], [-0.8, -0.18, 1.3, k.light]]);
  const c = win([-0.25, -0.6, 0.45], 0.01, 3.2, 2, k.black, k.white);
  const keys = [k.green, k.yellow, k.black].map((m, i) => put(c, box(0.78, 0.74, 0.12, 0.07), m, [-1 + i * 0.95, -0.1, 0.1]));
  const s = 0.13;
  const shape = outline([[0, 0], [0, -11.2], [2.6, -8.7], [4.3, -12.6], [6.3, -11.7], [4.6, -7.9], [8.1, -7.6]].map(([x, y]) => [x * s, y * s]));
  const cursor = group(board);
  put(cursor, extrude(shape, 0.12, 0.07), k.black);
  put(cursor, extrude(shape, 0.18, 0.01), k.yellow, [0, 0, 0.03]);
  // Where it goes, and what it clicks there.
  const stops: [number, number, Object3D][] = [[-1.25, -0.6, keys[0]], [-0.3, -0.6, keys[1]], [1.2, 0.75, b], [0.65, -0.6, keys[2]], [-1.6, 0.8, a]];
  return {
    group: g, ground: PAPER, seat: [-3.1, 0, 1.7],
    update: (t) => {
      const beat = t / 1.05;
      const i = Math.floor(beat);
      const f = beat - i;
      const [p, q] = [stops[i % 5], stops[(i + 1) % 5]];
      const go = ramp(f, 0, 0.62);
      const press = Math.sin(clamp01((f - 0.64) / 0.3) * Math.PI);
      cursor.position.set(mix(p[0], q[0], go), mix(p[1], q[1], go), 1.05 - press * 0.28);
      stops.forEach(([, , o]) => (o.userData.press = 0));
      q[2].userData.press = press;
      keys.forEach((o) => (o.position.z = 0.1 - o.userData.press * 0.07));
      a.position.z = -0.55 - (a.userData.press ?? 0) * 0.2;
      b.position.z = -0.1 - (b.userData.press ?? 0) * 0.2;
      board.rotation.y = Math.sin(t * 0.8) * 0.1;
      board.position.y = 1.75 + Math.sin(t * 1.4) * 0.06;
    },
  };
};

const frond = (len: number, droop: number, wide: number) => {
  const n = 18;
  const pos: number[] = [];
  const pt = (t: number): Three => [len * t, 0.55 * Math.sin(t * Math.PI * 0.62) - droop * t * t, 0];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const [p, q] = [pt(t), pt(Math.min(1, t + 0.045))];
    const l = wide * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14)) ** 0.7;
    for (const s of [-1, 1]) pos.push(...p, ...q, p[0] + l * 0.55, p[1] - l * 0.34, s * l);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return { g, rib: Array.from({ length: 9 }, (_, i) => pt(i / 8)) };
};
const palm = (p: Object3D, k: Kit, size = 1) => {
  const crown = group(p, [0, 0, 0], [0, 0, 0], size);
  const leaves = Array.from({ length: 9 }, (_, i) => {
    const f = group(crown, [0, 0.05, 0], [0, (i / 9) * Math.PI * 2 + 0.1, 0]);
    const { g, rib } = frond(1.55 + (i % 3) * 0.1, 0.85 + (i % 2) * 0.25, 0.36);
    put(f, g, k.leaf);
    put(f, tube(rib, 0.024, 16, false, 6), k.green);
    return f;
  });
  put(crown, orb(0.18, 18), k.wood);
  for (const [x, y, z] of [[0.17, -0.12, 0.15], [-0.15, -0.16, 0.16], [0.02, -0.25, 0.2]] as Three[]) put(crown, orb(0.12, 16), k.gold, [x, y, z]);
  return { crown, leaves };
};
const oasis = (k: Kit): Act => {
  const g = new Group();
  const base = [0.7, 1.2, 0.85, 1.6, 1.15, 2.7, 1.3, 1.8, 0.95, 1.3, 0.75];
  const gap = 0.62;
  const bars = base.map((h, i) => {
    const o = group(g, [(i - 5) * gap, 0, 0]);
    const mid = i === 5;
    put(o, cyl(0.2, 0.2, 1, 28), mid ? k.wood : i % 2 ? k.green : k.white, [0, 0.5, 0]);
    const cap = put(g, orb(0.2, 24), mid ? k.wood : i % 2 ? k.green : k.white, [(i - 5) * gap, h, 0]);
    return { o, cap, h, hit: 0 };
  });
  const { crown, leaves } = palm(g, k, 1.15);
  const height = (i: number, t: number) => base[i] * (i === 5 ? 1 : 0.78 + 0.3 * Math.sin(t * 3.1 + i * 1.7) * Math.sin(t * 1.3 + i));
  const order = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 9, 8, 7, 6, 4, 3, 2, 1];
  const BEAT = 0.46;
  return {
    group: g, ground: SAND, seat: [-3.4, 0, 1.6],
    update: (t) => {
      const beat = Math.max(0, t - 0.8) / BEAT;
      bars.forEach((b, i) => {
        const hit = order[Math.floor(beat) % order.length] === i && t > 0.8 ? Math.exp(-(beat % 1) * 5) : 0;
        const h = height(i, t) - hit * 0.25;
        b.o.scale.set(1, h, 1);
        b.cap.position.y = h;
      });
      crown.position.y = base[5] + 0.1;
      crown.rotation.set(Math.sin(t * 1.1) * 0.05, Math.sin(t * 0.5) * 0.2, Math.cos(t * 0.9) * 0.05);
      leaves.forEach((l, i) => (l.rotation.z = Math.sin(t * 1.8 + i) * 0.07));
    },
    // It plays the bars like a xylophone.
    ball: (t, at) => {
      if (t < 0.8) return;
      const beat = (t - 0.8) / BEAT;
      const i = Math.floor(beat);
      const f = beat - i;
      const [a, b] = [order[i % order.length], order[(i + 1) % order.length]];
      const long = Math.abs(a - b) > 1;
      at.set(mix((a - 5) * gap, (b - 5) * gap, f), mix(height(a, t), height(b, t), f) + 0.2 + arc(f) * 0.8, long ? arc(f) * 1.1 : 0);
    },
  };
};

const tiles = (k: Kit): Act => {
  const g = new Group();
  const S = 1.06;
  const face = (letter: string, bg: string) =>
    k.print(256, 256, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 256, 256);
      c.fillStyle = bg === "#ffbf1f" ? "#10160f" : "#ffffff";
      letters(c, 240);
      c.fillText(letter, 128, 145);
    });
  const hue = { g: ["#0a8c48", k.green], y: ["#ffbf1f", k.yellow], x: ["#1a221d", k.black] } as const;
  const shape = box(S, 0.44, S, 0.12);
  const top = new PlaneGeometry(S * 0.76, S * 0.76);
  const blank = k.mat("#c9c4b4");
  const board = group(g, [0, 0.9, 0], [0.62, 0, 0]);
  // The answer is QUBIT; the colours follow the real rules.
  const all = [["AUDIO", "xgxgx"], ["BUILT", "ygyxg"], ["QUBIT", "ggggg"]].flatMap(([word, colours], row) =>
    [...word].map((letter, i) => {
      const o = group(board, [(i - 2) * 1.16, 0.22, (row - 1) * 1.16]);
      const [bg, body] = hue[colours[i] as "g" | "y" | "x"];
      put(o, shape, body);
      put(o, top, face(letter, bg), [0, 0.225, 0], [-Math.PI / 2, 0, 0]);
      put(o, box(S * 0.98, 0.2, S * 0.98, 0.09), blank, [0, -0.14, 0]);
      const last = row === 2 && i === 4;
      if (last) put(o, box(S * 1.005, 0.24, S * 1.005, 0.1), k.yellow, [0, -0.13, 0]);
      return { o, last, delay: 0.35 + row * 0.75 + i * 0.12 };
    }),
  );
  return {
    group: g, ground: PAPER, seat: [-3.3, 0, 1.9],
    update: (t) =>
      all.forEach(({ o, last, delay }) => {
        const f = clamp01((t - delay) / 0.55);
        // The last one never makes up its mind.
        const spin = last && f === 1 ? (t - delay - 0.55) * 2.2 : 0;
        o.rotation.set(Math.PI * (1 - spring(f)) + spin, 0, last ? spin * 0.35 : 0);
        o.position.y = 0.22 + arc(f) * 0.7 + (last ? ramp(t, delay, delay + 0.8) * 0.85 : 0);
      }),
  };
};

/** For a project without its own act: its picture on a big board. */
export const poster = (k: Kit, img: HTMLImageElement | null): Act => {
  const g = new Group();
  const screen = k.mat("#ffffff");
  const board = group(g, [0, 2, -0.2], [-0.12, 0, 0]);
  put(board, box(4.6, 3.05, 0.2, 0.1), k.black);
  put(board, new PlaneGeometry(4.35, 2.8), screen, [0, 0, 0.11]);
  for (const s of [-1, 1]) put(g, cyl(0.07, 0.07, 1, 14), k.silver, [s * 1.5, 0.4, -0.25]);
  if (img) {
    const full = new Image();
    full.src = img.currentSrc || img.src;
    void full.decode().then(() => {
      const map = new Texture(full);
      map.colorSpace = SRGBColorSpace;
      const [ratio, want] = [full.naturalWidth / full.naturalHeight, 4.35 / 2.8];
      if (ratio > want) (map.repeat.x = want / ratio), (map.offset.x = (1 - map.repeat.x) / 2);
      else (map.repeat.y = ratio / want), (map.offset.y = 1 - map.repeat.y);
      map.needsUpdate = true;
      screen.map = map;
      screen.needsUpdate = true;
    }, () => {});
  }
  return { group: g, ground: PAPER, seat: [-3.1, 0, 1.7], update: (t) => void (board.rotation.y = Math.sin(t * 0.8) * 0.12) };
};

export const ACTS: Record<string, (k: Kit) => Act> = { mic, agents, ingots, pen, cross, bus, frame, windows, oasis, tiles };
