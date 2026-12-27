// Projects: a marble run. One long rail leads the ball from machine to machine,
// every machine in a world of its own colour, and the next colour spreads from
// the ball. The rail is laid just ahead of it.
import {
  BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, NoBlending, PlaneGeometry, Quaternion, Scene, ShaderMaterial, ShadowMaterial, Vector3,
  type Material, type Texture,
} from "three";
import { arc, clamp01, createFade, createKit, cyl, dissolve, mix, orb, put, ramp, slab, smooth, spring, type Kit } from "./kit";
import { MACHINES, poster, type Machine } from "./machines";
import type { Move, World } from "./types";
import { createSun, createView, shine, type Shot } from "./view";

const BALL = 0.55;
const SPAN = 26; // from one machine to the next
const NEAR = 30; // further away nothing is drawn

export interface Project {
  scene?: string;
  img: HTMLImageElement | null;
}

// -------------------------------------------------------------------- rail
const Z = new Vector3(0, 0, 1);

/** The rail through one machine, ready to be laid bit by bit. */
const layRail = (parent: Group, m: Machine, k: Kit, look: Material) => {
  const curve = new CatmullRomCurve3([...m.into, m.seat, ...m.out].map((p) => new Vector3(...p)), false, "centripetal");
  curve.arcLengthDivisions = 1200;
  const length = curve.getLength();
  const N = Math.round(length * 9);
  const step = length / N;
  const points = curve.getSpacedPoints(N);
  const seatAt = new Vector3(...m.seat);
  const seat = points.reduce((best, p, i) => (p.distanceTo(seatAt) < points[best].distanceTo(seatAt) ? i : best), 0);

  // Across the rail, and away from it: this way round, loops are ridden inside.
  const frames = points.map((_, i) => {
    const t = points[Math.min(N, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
    const side = Z.clone().addScaledVector(t, -t.z).normalize();
    return { t, side, up: new Vector3().crossVectors(side, t) };
  });
  const open = (i: number) => {
    const [a, b] = m.gap ?? [0, 0];
    return a + b > 0 && i > seat - a / step && i < seat + b / step;
  };
  const DROP = BALL * 0.86;
  const bars: { mesh: Mesh; from: number; to: number; tips: { tip: Mesh; i: number }[] }[] = [];
  const bar = (from: number, to: number, off: number) => {
    const SIDES = 8;
    const [pos, nor, idx]: [number[], number[], number[]] = [[], [], []];
    for (let i = from; i <= to; i++) {
      const { side, up } = frames[i];
      for (let j = 0; j < SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const n = [side.x * c + up.x * s, side.y * c + up.y * s, side.z * c + up.z * s];
        nor.push(...n);
        const p = points[i];
        pos.push(p.x + side.x * off - up.x * DROP + n[0] * 0.075, p.y + side.y * off - up.y * DROP + n[1] * 0.075, p.z + side.z * off - up.z * DROP + n[2] * 0.075);
      }
      if (i < to) for (let j = 0; j < SIDES; j++) {
        const a = (i - from) * SIDES + j;
        const b = (i - from) * SIDES + ((j + 1) % SIDES);
        idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    const mesh = put(parent, g, look);
    const tips = [from, to].filter((i) => open(i - 1) || open(i + 1)).map((end) => {
      const { side, up } = frames[end];
      const tip = put(mesh, orb(0.15, 16), k.gold, points[end].clone().addScaledVector(side, off).addScaledVector(up, -DROP).toArray());
      return { tip, i: end };
    });
    bars.push({ mesh, from, to, tips });
  };
  const runs: [number, number][] = [];
  for (let i = 0, from = 0; i <= N; i++) {
    if (i === N || open(i + 1)) {
      if (!open(i) && i > from) runs.push([from, i]);
      while (i < N && open(i + 1)) i++;
      from = i + 1;
    }
  }
  runs.forEach(([a, b]) => [-0.31, 0.31].forEach((off) => bar(a, b, off)));

  const matrix = new Matrix4();
  const turn = new Quaternion();
  const every = (gap: number, ok: (i: number) => boolean) => {
    const out: number[] = [];
    for (let d = gap / 2; d < length; d += gap) {
      const i = Math.round(d / step);
      if (i <= N && !open(i) && ok(i)) out.push(i);
    }
    return out;
  };
  const many = (shape: BufferGeometry, material: Material, at: number[], place: (i: number) => Matrix4) => {
    const mesh = new InstancedMesh(shape, material, Math.max(1, at.length));
    at.forEach((i, n) => mesh.setMatrixAt(n, place(i)));
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
    return { mesh, at, all: Float32Array.from(mesh.instanceMatrix.array) };
  };
  const ties = many(slab(0.13, 0.07, 0.86), look, every(0.62, () => true), (i) => {
    const { t, side, up } = frames[i];
    matrix.makeBasis(t, up, side);
    return matrix.setPosition(points[i].clone().addScaledVector(up, -DROP - 0.09));
  });
  const legs = many(cyl(0.07, 0.07, 1, 10), look, every(3.3, (i) => frames[i].up.y > 0.8 && points[i].y > 0.95), (i) => {
    const h = points[i].y - DROP - 0.1;
    return matrix.compose(new Vector3(points[i].x, h / 2, points[i].z), turn.identity(), new Vector3(1, h, 1));
  });

  // What is left of the way in while the ball stays: clear of the words.
  // A stub too short to look like a rail goes as well.
  const clear = [-5.3, -4.2].map((x) => {
    const i = points.findIndex((p) => p.x > x);
    return ((seat - i) * step - (m.gap?.[0] ?? 0) < 1.8 ? seat : i) * step;
  });

  return {
    length,
    seat: seat * step,
    clear,
    at(d: number, out: Vector3) {
      const f = Math.max(0, Math.min(N, d / step));
      const i = Math.min(N - 1, Math.floor(f));
      return out.lerpVectors(points[i], points[i + 1], f - i);
    },
    /** Shows the rail between two points. */
    show(start: number, end: number) {
      const [a, b] = [Math.ceil(start / step), Math.floor(end / step)];
      bars.forEach(({ mesh, from, to, tips }) => {
        const [first, stop] = [Math.max(from, a), Math.min(to, b)];
        mesh.visible = stop > first;
        mesh.geometry.setDrawRange((first - from) * 48, Math.max(0, stop - first) * 48);
        tips.forEach(({ tip, i }) => (tip.visible = i >= a && i <= b));
      });
      for (const { mesh, at, all } of [ties, legs]) {
        const first = at.findIndex((i) => i >= a);
        const stop = at.findIndex((i) => i > b);
        if (first < 0) mesh.count = 0;
        else {
          mesh.count = Math.max(0, (stop < 0 ? at.length : stop) - first);
          if (first !== mesh.userData.first) {
            (mesh.instanceMatrix.array as Float32Array).set(all.subarray(first * 16));
            mesh.instanceMatrix.needsUpdate = true;
            mesh.userData.first = first;
          }
        }
      }
    },
  };
};

export const createTrack = (projects: Project[], environment: Texture): World => {
  const scene = new Scene();
  scene.environment = environment;
  scene.environmentIntensity = 0.72;
  const fade = createFade();
  fade.uFlat.value = 0;
  const k = createKit(fade);
  const { camera, aim } = createView();
  const sun = createSun(13);
  scene.add(sun, sun.target);
  // Machines are built standing up; the worlds have z up.
  const stage = new Group();
  stage.rotation.x = Math.PI / 2;
  scene.add(stage);

  // ---------------------------------------------------------------- colours
  const paint = {
    uA: { value: new Color() }, uB: { value: new Color() }, uSpread: { value: new Vector3() }, uSize: { value: [1, 1] },
    uHole: fade.uHole,
  };
  const paper = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: paint, blending: NoBlending, depthTest: false, depthWrite: false,
      vertexShader: "void main(){ gl_Position = vec4(position.xy, 1., 1.); }",
      fragmentShader: `uniform vec3 uA, uB, uSpread, uHole; uniform vec2 uSize;
        void main(){
          vec2 p = gl_FragCoord.xy;
          float d = distance(p, uSpread.xy);
          vec3 c = mix(uA, uB, 1. - smoothstep(uSpread.z - 1., uSpread.z + 1., d));
          float edge = step(1., uSpread.z) * (1. - smoothstep(0., .012 * uSize.y, abs(d - uSpread.z)));
          vec2 q = p / uSize;
          c *= 1.04 - .2 * smoothstep(.25, 1.15, distance(q, vec2(.62, .55)));
          c = mix(c, vec3(1.), .75 * edge);
          float a = 1. - smoothstep(uHole.z - 1., uHole.z + 1., distance(p, uHole.xy));
          gl_FragColor = vec4(c * a, a);
        }`,
    }),
  );
  paper.frustumCulled = false;
  paper.renderOrder = -10;
  scene.add(paper);
  const shade = new ShadowMaterial({ color: "#04100b", opacity: 0.3 });
  shade.onBeforeCompile = (shader) => {
    shader.uniforms.uHole = fade.uHole;
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform vec3 uHole;\nvoid main() {")
      .replace("#include <fog_fragment>", "#include <fog_fragment>\ngl_FragColor.a *= 1. - smoothstep(uHole.z - 1., uHole.z + 1., distance(gl_FragCoord.xy, uHole.xy));");
  };
  const floor = new Mesh(new PlaneGeometry(90, 70), shade);
  floor.receiveShadow = true;
  scene.add(floor);

  // ---------------------------------------------------------------- machines
  const srgb = (c: string) => new Color(c).convertLinearToSRGB();
  const stations = projects.map(({ scene: name, img }, i) => {
    const home = new Group();
    home.position.x = i * SPAN;
    stage.add(home);
    const parts: { g: Group; delay: number; size: number }[] = [];
    const on = (a: number, b: number, turn = 0, size = 1) => {
      const g = new Group();
      g.position.set(a, 0, b);
      g.rotation.y = turn;
      home.add(g);
      parts.push({ g, delay: (a + 5) * 0.05 + (b > 0 ? 0.1 : 0), size });
      return g;
    };
    const machine = (MACHINES[name ?? ""] ?? poster)(k, on, img);
    const track = new Group();
    home.add(track);
    const rail = layRail(track, machine, k, machine.rail ?? k.white);
    const moon = new Mesh(new CircleGeometry(5.7, 96), dissolve(new MeshBasicMaterial({ color: new Color(machine.back).offsetHSL(0, 0, machine.ink ? 0.05 : 0.07), toneMapped: false }), fade));
    moon.position.set(0.6, 3.6, -8);
    home.add(moon);
    return { machine, home, parts, rail, moon, x: i * SPAN, back: srgb(machine.back), open: 0, t: 0, join: 0 };
  });
  const last = stations.length - 1;

  // ---------------------------------------------------------------- ball
  const here = new Vector3();
  const live = new Vector3();
  const seat = new Vector3();
  const ball = new Vector3();
  const spot = new Vector3();
  let clock = 0;
  let tilt = [0, 0];

  /** Where the ball is while it stays, relative to its seat. */
  const play = (i: number, much: number) => {
    const { machine, t, join } = stations[i];
    if (!machine.ball || join <= 0 || much <= 0) return;
    seat.set(...machine.seat);
    live.copy(seat);
    machine.ball(t, live);
    here.addScaledVector(live.sub(seat), smooth(join) * much);
  };
  /** Puts the ball at `leg` and returns how far the rail has to be laid. */
  const travel = (leg: number) => {
    const i = Math.min(last, Math.floor(leg));
    const g = leg - i;
    if (i < 0) {
      const { rail } = stations[0];
      const d = rail.seat * mix(smooth(clamp01((g - 0.14) / 0.86)), clamp01((g - 0.14) / 0.86), 0.45);
      rail.at(d, here);
      return { station: 0, d };
    }
    const s = stations[i];
    if (i === last) {
      const roll = clamp01(g / 0.42);
      const d = mix(s.rail.seat, s.rail.length, mix(roll, roll * roll, 0.6));
      s.rail.at(d, here);
      play(i, 1 - ramp(g, 0, 0.1));
      const fly = clamp01((g - 0.42) / 0.5);
      if (fly > 0) here.set(here.x + fly * 7, mix(here.y, 2, fly) + arc(fly) * 4.2, here.z);
      here.x += s.x;
      return { station: i, d };
    }
    const rest = s.rail.length - s.rail.seat;
    const d = mix(g, smooth(g), 0.6) * (rest + stations[i + 1].rail.seat);
    if (d < rest) {
      s.rail.at(s.rail.seat + d, here);
      play(i, 1 - ramp(g, 0, 0.13));
      here.x += s.x;
      return { station: i, d: s.rail.seat + d };
    }
    stations[i + 1].rail.at(d - rest, here);
    here.x += stations[i + 1].x;
    return { station: i + 1, d: d - rest };
  };

  // ---------------------------------------------------------------- frame
  const shot: Shot = { target: new Vector3(), size: 11, pitch: 13, yaw: 0, shift: [0, 0] };
  const update = (m: Move) => {
    const { dt, u, leg, screen } = m;
    const inside = m.k;
    const { tall, W, H } = screen;
    clock += dt;

    const c = Math.max(0, Math.min(last, u));
    const j = Math.min(last, Math.floor(c));
    const n = Math.min(last, j + 1);
    const w = c - j;
    const between = smooth(clamp01(Math.sin(w * Math.PI) * 1.6));
    const middle = mix(stations[j].x, stations[n].x, w);

    stations.forEach((s, i) => {
      s.home.visible = Math.abs(s.x - middle) < NEAR;
      const near = leg > i - 0.24 && leg < i + 0.2 && inside > 0.3;
      const still = Math.abs(leg - i) < 1e-6 && inside === 1;
      s.open = clamp01(s.open + (near ? dt / 1.35 : -dt / 0.5));
      s.join = clamp01(s.join + (still && s.open > 0.75 ? dt * 1.25 : -dt * 2.6));
      if (!s.open) s.t = 0;
      else if (s.open > 0.3) s.t += dt;
      if (s.open) s.machine.run(s.t, s.open);
      s.parts.forEach(({ g, delay, size }) => {
        const z = near ? spring(clamp01((s.open * 1.5 - delay) / 0.55)) : smooth(s.open);
        g.visible = z > 0.002;
        g.scale.setScalar(Math.max(0.001, z * size));
      });
      const disc = near ? spring(clamp01(s.open * 1.4)) : smooth(s.open);
      s.moon.visible = disc > 0.002;
      s.moon.scale.setScalar(Math.max(0.001, disc));
    });

    const { station, d } = travel(leg);
    // The rail is laid a few steps ahead of the ball and taken up behind it,
    // so it is never in the way of the words.
    const ahead = d + 11 * ramp(inside, 0.06, 0.4);
    const { rail: under } = stations[station];
    const behind = mix(tall || d > under.seat + 1 ? d - 9 : Math.max(d - 4.6, under.clear[W / H > 1.5 && W >= 1400 ? 0 : 1]), d - 9, between);
    stations.forEach(({ rail }, i) => {
      if (i === station) rail.show(behind, ahead);
      else if (i === station - 1) rail.show(behind + rail.length, rail.length);
      else if (i === station + 1) rail.show(0, ahead - stations[station].rail.length);
      else rail.show(0, 0);
    });
    ball.set(here.x, -here.z, here.y);

    // ------------------------------------------------ the camera
    tilt = tilt.map((v, i) => v + ((m.mouse ? (i ? m.mouse.y : m.mouse.x) : 0) - v) * Math.min(1, dt * 3));
    shot.target.set(middle + 0.2, 0, mix(stations[j].machine.look ?? 2.95, stations[n].machine.look ?? 2.95, w)).lerp(ball, Math.max(between * 0.92, 1 - smooth(clamp01(inside * 1.25 - 0.25))));
    const fit = tall ? 11 / Math.max(0.42, Math.min(0.58, W / H)) : 11.4 * Math.max(1, (1.66 * H) / W) * Math.max(1, Math.min(1.08, 1440 / W));
    shot.size = mix(fit, tall ? 17 : 10, between);
    shot.pitch = mix(mix(stations[j].machine.pitch ?? 13, stations[n].machine.pitch ?? 13, w), 20, between) - tilt[1] * 3;
    shot.yaw = mix(-9 + Math.sin(clock * 0.3) * 2.5 + tilt[0] * 7, -27, between);
    shot.shift = tall ? [0, 0.4] : [0.4 * (1 - between), -0.02];
    aim(screen, shot, m.spot, ball, BALL, smooth(inside));

    // ------------------------------------------------ colours
    spot.copy(ball).project(camera);
    const { ratio } = m;
    const px = [(spot.x * 0.5 + 0.5) * W * ratio, (spot.y * 0.5 + 0.5) * screen.fullH * ratio];
    const far = Math.hypot(W, screen.fullH) * ratio * 1.08;
    const i = Math.max(0, Math.min(last, Math.floor(leg)));
    const spread = leg > 0 && i < last ? ramp(leg - i, 0.26, 0.62) : 0;
    paint.uA.value.copy(stations[i].back);
    paint.uB.value.copy(stations[Math.min(last, i + 1)].back);
    paint.uSpread.value.set(px[0], px[1], spread ** 1.4 * far);
    paint.uSize.value = [W * ratio, screen.fullH * ratio];
    fade.uHole.value = [px[0], px[1], inside >= 0.7 ? 1e5 : ramp(inside, 0.03, 0.7) ** 1.5 * far];

    floor.position.set(shot.target.x, 6, 0);
    sun.target.position.set(shot.target.x, shot.target.y, 1.5);
    shine(sun, m.light, -7, -10, 15, smooth(inside));
    m.ball.copy(ball);
    m.floor = ball.z - BALL;
    m.roll.set(ball.x, ball.y);
    return true;
  };

  return {
    scene, camera, update, ballRadius: BALL,
    leave: () => {},
    clear: () => ({ color: "#000000", alpha: 0 }),
    all: stations.map((s) => [s.home]),
    ink: stations.map((s) => !!s.machine.ink),
  };
};
