// Projects: the pitch breaks into hexagons, like the panels of the ball. It
// jumps from project to project; every landing sends a wave through the ground
// and lifts the project out of it.
import { Color, Group, InstancedMesh, Matrix4, Plane, Raycaster, Scene, Vector3, type Texture } from "three";
import { ACTS, poster } from "./acts";
import { arc, clamp01, createFade, createKit, dissolve, extrude, mix, outline, ramp, smooth, spring } from "./kit";
import type { Move, World } from "./types";
import { createSun, createView, shine, type Shot } from "./view";

const BALL = 0.55;
const CELL = 1.75; // distance between two hexagons
const ROW = CELL * 0.8660254;
const COLS = 32;
const ROWS = 34;
const STAGE = 0.62;

export interface Project {
  scene?: string;
  img: HTMLImageElement | null;
}

export const createHive = (projects: Project[], environment: Texture): World => {
  const scene = new Scene();
  scene.environment = environment;
  scene.environmentIntensity = 0.6;
  const fade = createFade();
  const k = createKit(fade);
  const { camera, aim } = createView();
  const sun = createSun(14);
  scene.add(sun, sun.target);

  const snap = (x: number, y: number) => {
    const r = Math.round(y / ROW);
    const off = (r & 1) / 2;
    return { x: CELL * (Math.round(x / CELL - off) + off), y: r * ROW };
  };
  const stations = projects.map(({ scene: name, img }, i) => {
    const act = ACTS[name ?? ""]?.(k) ?? poster(k, img);
    const { x, y } = snap(i % 2 ? -4.4 : 4.4, i * 15);
    const holder = new Group();
    holder.rotation.x = Math.PI / 2;
    holder.position.set(x, y, 0);
    holder.add(act.group);
    scene.add(holder);
    return { act, x, y, holder, side: i % 2 ? -1 : 1, open: 0, t: 0, join: 0, beat: 0, colour: new Color(act.ground) };
  });
  const last = stations.length - 1;
  const from = { x: stations[0].x - 3, y: stations[0].y - 15 };
  const to = { x: stations[last].x - 1, y: stations[last].y + 13 };

  // ---------------------------------------------------------------- ground
  const rim = CELL / Math.sqrt(3) - 0.05;
  const hex = extrude(outline(Array.from({ length: 6 }, (_, i): [number, number] => [(rim - 0.05) * Math.sin((i * Math.PI) / 3), (rim - 0.05) * Math.cos((i * Math.PI) / 3)])), 5, 0.05);
  hex.translate(0, 0, -5.05);
  const turf = dissolve(k.mat("#ffffff", { roughness: 0.62, clearcoat: 0.18 }), fade, true);
  const cells = new InstancedMesh(hex, turf, COLS * ROWS);
  cells.frustumCulled = false;
  cells.castShadow = cells.receiveShadow = true;
  const greens = [new Color("#07894a"), new Color("#067840")];
  const crest = new Color("#7af0ae");
  const gold = new Color("#ffc93c");
  const paint = new Color();
  for (let i = 0; i < COLS * ROWS; i++) cells.setColorAt(i, greens[0]);
  scene.add(cells);

  const waves: { x: number; y: number; age: number; power: number }[] = [];
  const splash = (x: number, y: number, power: number) => {
    if (waves.length > 9) waves.shift();
    waves.push({ x, y, age: 0, power });
  };
  /** Height of the ground, and how bright it glows. */
  const swell = (x: number, y: number) => {
    let h = 0;
    let glow = 0;
    for (const w of waves) {
      const d = Math.hypot(x - w.x, y - w.y);
      const off = d - w.age * 11;
      const power = w.power * Math.exp(-w.age * 1.15);
      h += power * Math.exp(-((off / 2) ** 2)) * 1.25 - power * 0.5 * Math.exp(-(((off + 3.4) / 1.8) ** 2));
      glow += power * Math.exp(-((off / 1.3) ** 2));
    }
    return { h, glow };
  };

  // ---------------------------------------------------------------- pointer
  const ray = new Raycaster();
  const flat = new Plane(new Vector3(0, 0, 1), 0);
  const finger = new Vector3();
  const under = new Vector3();
  let touch = 0;

  const ball = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const live = new Vector3();
  const m4 = new Matrix4();
  const shot: Shot = { target: new Vector3(), size: 10, pitch: 24, yaw: 0, shift: [0, 0] };
  let clock = 0;
  let beat = NaN;

  const stageTop = (i: number) => STAGE * spring(clamp01(stations[i].open * 1.7));
  /** Where the ball rests at a stop: on the edge, or playing along. */
  const seat = (i: number, out: Vector3) => {
    const { act, x, y, t, join } = stations[i];
    out.set(...act.seat);
    if (act.ball && join > 0) {
      live.set(...act.seat);
      act.ball(t, live);
      out.lerp(live, smooth(join));
    }
    return out.set(x + out.x, y - out.z, stageTop(i) + out.y + BALL);
  };

  const update = (m: Move) => {
    const { dt, u, leg, screen } = m;
    const inside = m.k;
    const { tall } = screen;
    clock += dt;
    fade.uFlat.value = 1 - ramp(inside, 0.02, 0.16);

    // ------------------------------------------------ the ball
    const i = Math.floor(leg);
    const g = leg - i;
    const stop = g === 0 ? i : -1;
    stations.forEach((s, j) => {
      const here = leg > j - 0.01 && leg < j + 0.1 && inside > 0.7;
      s.open = clamp01(s.open + (here ? dt / 1.25 : -dt / 0.55));
      s.join = clamp01(s.join + (stop === j && s.open === 1 ? dt * 1.3 : -dt * 3));
      s.holder.visible = s.open > 0;
      if (!s.open) return void (s.t = s.beat = 0);
      if (s.open > 0.3) s.t += dt;
      s.act.update?.(s.t, s.open);
      const up = here ? spring(clamp01((s.open - 0.12) / 0.75)) : smooth(s.open);
      s.holder.position.z = stageTop(j) + 0.02 - (1 - up) * 6;
      s.holder.scale.setScalar(0.55 + 0.45 * up);
      if (s.act.pulse && s.open === 1 && (s.beat += dt) > s.act.pulse) {
        s.beat = 0;
        splash(s.x, s.y, 0.28);
      }
    });
    if (i < 0) a.set(from.x, from.y, BALL);
    else seat(Math.min(i, last), a);
    if (i + 1 > last) b.set(to.x, to.y, BALL);
    else seat(i + 1, b);
    const hops = i >= last ? 1 : 3;
    const hop = Math.min(hops - 1, Math.floor(g * hops));
    const f = g * hops - hop;
    // Round the outside of what is standing there, not through it.
    const bend = i < 0 || i >= last ? 0 : Math.sign(stations[i + 1].x - stations[i].x) * 3.4 * arc(g) * (1 - g);
    ball.lerpVectors(a, b, g);
    ball.x += bend;
    const low = swell(ball.x, ball.y).h * inside;
    const ends = [hop === 0 ? a.z : BALL, hop === hops - 1 ? b.z : BALL];
    ball.z = mix(ends[0], ends[1], f) + arc(f) * (i >= last ? 5.2 : i < 0 ? 2.6 : 3.5);
    if (f > 0 || stop >= 0) ball.z += Math.max(0, low) * (1 - arc(f)) * 0.6;
    const step = Math.floor(leg * 3 + 1e-6);
    if (!Number.isNaN(beat) && step !== beat && inside > 0 && (i < last || g === 0)) splash(ball.x, ball.y, stop >= 0 ? 1.15 : 0.7);
    if (Number.isNaN(beat)) splash(ball.x, ball.y, 1.3);
    if (i >= last && g > 0.985 && beat !== step) splash(ball.x, ball.y, 1.2);
    beat = step;

    // ------------------------------------------------ the camera
    const c = Math.max(0, Math.min(last, u));
    const j = Math.min(last, Math.floor(c));
    const n = Math.min(last, j + 1);
    const w = c - j;
    const between = arc(w);
    const side = mix(stations[j].side, stations[n].side, smooth(w));
    shot.target.set(mix(stations[j].x, stations[n].x, w), mix(stations[j].y, stations[n].y, w), tall ? 1.7 : 1.75);
    // Stay with the ball until it has reached the first project.
    shot.target.lerp(a.set(ball.x, ball.y, shot.target.z), 1 - smooth(clamp01(inside * 1.25 - 0.25)));
    shot.size = (tall ? 9.4 / Math.max(0.42, screen.W / screen.H) : 10.4 * Math.max(1, (1.5 * screen.H) / screen.W)) + between * 4.5;
    shot.pitch = 25 + between * 13;
    shot.yaw = side * -13 + Math.sin(clock * 0.35) * 3;
    shot.shift = tall ? [0, 0.42] : [side * 0.44, 0.06];
    aim(screen, shot, m.spot, ball, BALL, smooth(inside));
    const eye = camera.position.distanceTo(shot.target);
    fade.uNear.value = mix(200, eye + 13, ramp(inside, 0.1, 0.6));
    fade.uFar.value = mix(260, eye + 27, ramp(inside, 0.1, 0.6));

    // ------------------------------------------------ the ground
    for (let q = waves.length - 1; q >= 0; q--) if ((waves[q].age += dt) > 3.4) waves.splice(q, 1);
    touch += ((m.mouse ? 1 : 0) - touch) * Math.min(1, dt * 6);
    if (m.mouse) {
      ray.setFromCamera(m.mouse, camera);
      if (ray.ray.intersectPlane(flat, under)) finger.lerp(under, Math.min(1, dt * 12));
    }
    const cx = mix(ball.x, shot.target.x, inside);
    const cy = mix(ball.y, shot.target.y, inside) + inside * 11;
    const eyeY = shot.target.y;
    const r0 = Math.round(cy / ROW) - ROWS / 2;
    const alive = ramp(inside, 0.08, 0.5);
    let id = 0;
    for (let row = r0; row < r0 + ROWS; row++) {
      const off = (row & 1) / 2;
      const q0 = Math.round(cx / CELL - off) - COLS / 2;
      const y = row * ROW;
      for (let q = q0; q < q0 + COLS; q++, id++) {
        const x = CELL * (q + off);
        const noise = Math.abs(Math.sin(row * 127.1 + q * 311.7) * 43758.5453) % 1;
        const wave = swell(x, y);
        let calm = 1;
        let lift = 0;
        paint.copy(greens[((Math.floor(row / 3) % 2) + 2) % 2]).multiplyScalar(0.93 + noise * 0.14);
        for (const s of stations) {
          if (s.open <= 0 || Math.abs(y - s.y) > 9) continue;
          const d = Math.hypot(x - s.x, y - s.y) / CELL;
          if (d > 2.3) continue;
          // Tile by tile, from the middle outwards.
          const o = clamp01(s.open * 1.9 - d * 0.18);
          lift = STAGE * spring(o);
          calm = 1 - smooth(o);
          paint.lerp(s.colour, smooth(clamp01(o * 1.6)));
        }
        const near = touch * Math.exp(-((x - finger.x) ** 2 + (y - finger.y) ** 2) / 5) * calm;
        const rest = (noise - 0.5) * 0.24 + Math.sin(x * 0.35 + clock * 0.9) * Math.cos(y * 0.28 - clock * 0.7) * 0.2;
        // The ground climbs around the ball like the stands of a stadium.
        const away = Math.hypot(x - cx, y - eyeY);
        const bowl = ramp(away, 7.5, 25) * (3.6 + noise * 2.6) * (0.35 + 0.65 * ramp(y - eyeY, -4, 8));
        const z = lift + (rest * calm + wave.h * calm + near * 0.55 + bowl) * alive;
        paint.lerp(crest, Math.min(0.62, Math.max(0, wave.glow) * 0.75) * calm * alive);
        if (near > 0.02) paint.lerp(gold, Math.min(0.9, near * near));
        cells.setMatrixAt(id, m4.makeTranslation(x, y, z));
        cells.setColorAt(id, paint);
      }
    }
    cells.instanceMatrix.needsUpdate = true;
    cells.instanceColor!.needsUpdate = true;

    sun.target.position.set(shot.target.x, shot.target.y + 2, 0);
    shine(sun, m.light, -9, -9, 17, smooth(inside));
    m.ball.copy(ball);
    m.floor = Math.max(0, low);
    m.roll.set(ball.x, ball.y);

    // The ground fades back into plain pitch where the words are.
    const { ratio, words } = m;
    const [W, H] = [screen.W * ratio, screen.H * ratio];
    fade.uBack.value = [0, 0, 0, 0];
    if (tall) fade.uWords.value = [0, mix(-0.3, 0.43, words) * H, 0, -1 / (0.16 * H)];
    else if (side > 0) fade.uWords.value = [mix(-0.4, 0.42, words) * W, 0, -1 / (0.2 * W), 0];
    else fade.uWords.value = [mix(1.4, 0.53, words) * W, 0, 1 / (0.15 * W), 0];
    return true;
  };

  return {
    scene, camera, update, ballRadius: BALL,
    leave: () => void (beat = NaN),
    clear: () => ({ color: "#000000", alpha: 0 }),
    all: stations.map((s) => [s.holder]),
  };
};
