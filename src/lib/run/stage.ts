// One ball, one run. The page is a pitch seen from above; this draws the ball
// on it, in the same camera the page's own CSS perspective uses, so real text
// and 3D share one space.
import {
  Color,
  DirectionalLight,
  Group,
  Mesh,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from "three";
import { createGoal, kickTo, type Shot } from "./goal";
import { createLetters } from "./letters";
import { materials, shadowMaterial, surroundings } from "./looks";
import { ballRadius, measureRoute, type Route } from "./route";
import { createShell } from "./shell";
import { createTrail } from "./trail";
import { createTour, type Tour } from "./worlds/tour";
import type { Move, World } from "./worlds/types";

// Keep in step with the first-paint transform in Hero.astro.
const CAMERA = { distance: 1.5, tilt: 53, lift: 0.12, shift: 0.19 };
const FINISH = { tilt: 60, lift: 0, shift: 0.03 };

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

export const startRun = (canvas: HTMLCanvasElement) => {
  const root = document.documentElement;
  const field = document.querySelector<HTMLElement>(".field")!;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.setClearColor(new Color(0), 0);
  renderer.shadowMap.enabled = true; // only the worlds have real shadows
  renderer.shadowMap.type = PCFShadowMap;
  // Asking for shader logs makes the browser wait for the graphics card.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;

  const scene = new Scene();
  scene.environment = surroundings(renderer);
  scene.environmentIntensity = 0.82;
  const camera = new PerspectiveCamera();
  // rig = the camera move, floor = the page. x right, y up the page, z up.
  const rig = new Group();
  const floor = new Group();
  scene.add(rig);
  rig.add(floor);
  const sun = new DirectionalLight("#fff4dc", 2.1);
  rig.add(sun, sun.target);

  const look = materials(renderer, document.querySelector<HTMLElement>("[data-number]")?.dataset.number ?? "");
  const shell = createShell(look);
  const goal = createGoal();
  floor.add(goal.group, shell.group);

  const quad = new PlaneGeometry(1, 1);
  const makeShadow = () => {
    const m = new Mesh(quad, shadowMaterial());
    m.renderOrder = -1;
    m.frustumCulled = false;
    floor.add(m);
    return m;
  };
  const cast = makeShadow();
  const contact = makeShadow();

  const letters = createLetters();
  const note = document.querySelector<HTMLElement>("[data-note]");
  const trail = createTrail(field);
  const worldEls = [...document.querySelectorAll<HTMLElement>("[data-world]")];
  const tours = worldEls.map(createTour);

  let route: Route;
  let R = 1;
  let fullH = 1;
  let places: { el: HTMLElement; s: number }[] = [];
  let goalAt = { x: 0, y: 0 };
  let finishStop = 0;
  let finishPin: Route["pins"][number] | undefined;
  let pageEnd = 0;

  const measure = () => {
    route = measureRoute();
    const { W, H } = route;
    R = ballRadius(W, H);
    root.classList.add("measuring");
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top + window.scrollY, w: r.width, h: r.height };
    };

    tours.forEach((t) => t.measure(route));
    const last = tours.find((t) => t.name === "track")?.ends();
    const close = document.querySelector("[data-close]");
    // At the top of the jump that leaves the last project.
    shell.setLayout(last ? last.out + (last.leave - last.out) * 0.4 : Infinity, close ? box(close).y - H * 0.55 : Infinity);

    const finish = route.pins.find((p) => p.name === "finish");
    finish?.ground.style.setProperty("--phase", `${-finish.from}px`);
    const goalEl = document.querySelector<HTMLElement>("[data-goal]");
    if (goalEl && finish) {
      const g = goalEl.getBoundingClientRect();
      const inner = goalEl.closest("[data-pin-inner]")!.getBoundingClientRect();
      goalAt = { x: g.left + g.width / 2, y: g.bottom - inner.top };
      goal.setSize(g.width, g.width * 0.36, g.height);
    }
    finishStop = finish ? finish.from : Infinity;
    finishPin = finish;
    pageEnd = root.scrollHeight - window.innerHeight;

    root.classList.remove("measuring");

    places = [...document.querySelectorAll<HTMLElement>("[data-place]")].map((el) => ({
      el,
      s: route.stops.find((s) => el.parentElement!.contains(s.el))?.s ?? 0,
    }));
    letters.measure(route.pins);
    trail.measure(route);

    const P = CAMERA.distance * H;
    camera.fov = (2 * Math.atan(H / 2 / P) * 180) / Math.PI;
    camera.aspect = W / H;
    camera.near = P * 0.04;
    camera.far = P * 8;
    camera.position.set(0, 0, P);
    camera.updateProjectionMatrix();
    // Phones hide their address bar: draw as far down as the screen can get,
    // but keep the camera centred on the smaller size the sections use.
    fullH = Math.max(H, canvas.clientHeight);
    camera.setViewOffset(W, H, 0, 0, W, fullH);
    renderer.setSize(W, fullH, false);
  };

  let ratio = Math.min(2, window.devicePixelRatio || 1);
  renderer.setPixelRatio(ratio);

  // ---------------------------------------------------------------- state
  let scroll = window.scrollY;
  let s = scroll;
  let sv = 0;
  const spin = new Quaternion().setFromAxisAngle(new Vector3(0.5, 0.8, 0.2).normalize(), 0.9);
  const ball = new Vector3();
  const prev = new Vector2(NaN, NaN);
  const dodge = { x: 0, y: 0, vx: 0, vy: 0 };
  const mouse = { x: -1e4, y: -1e4, live: false };
  let drop = 0; // seconds since the ball was dropped on the spot
  let bounces = 0;
  let shot: Shot | null = null;
  let goals = 0;
  let lastStop = -1;
  const axis = new Vector3();
  const turn = new Quaternion();

  // The drop: three bounces, then still. Height in ball sizes over time.
  const FALL = [
    { from: 0, to: 0.62, h: 9 },
    { from: 0.62, to: 1.22, h: 1.9 },
    { from: 1.22, to: 1.6, h: 0.75 },
    { from: 1.6, to: 1.82, h: 0.22 },
  ];
  const fallHeight = (t: number) => {
    const part = FALL.find((f) => t < f.to);
    if (!part) return 0;
    if (part === FALL[0]) return part.h * (1 - (t / part.to) ** 2);
    const k = (t - part.from) / (part.to - part.from);
    return part.h * 4 * k * (1 - k);
  };

  const setTilt = (ground: HTMLElement, k: number, cam: { tilt: number; lift: number; shift: number }) => {
    const { H } = route;
    ground.classList.toggle("is-tilted", k > 0);
    ground.style.transform =
      k > 0
        ? `perspective(${CAMERA.distance * H}px) translateZ(${-cam.lift * H * k}px) rotateX(${cam.tilt * k}deg) translateY(${-cam.shift * H * k}px)`
        : "none";
  };

  const pose = (k: number, cam: { tilt: number; lift: number; shift: number }) => {
    rig.position.z = -cam.lift * route.H * k;
    rig.rotation.x = (-cam.tilt * k * Math.PI) / 180;
    floor.position.y = cam.shift * route.H * k;
    scene.environmentRotation.x = (-cam.tilt * k * Math.PI) / 180;
  };

  let tilts = [-1, -1];
  let wasParked = false;
  const play = document.querySelector<HTMLElement>("[data-play]");

  // ---------------------------------------------------------------- frame
  const frame = (dt: number) => {
    const { W, H } = route;
    let busy = false;
    const y = window.scrollY;
    if (Math.abs(y - scroll) > 0.01) busy = true;
    // Once the last scene has been played, it scrolls away as one picture.
    const end = finishPin && finishPin.to < pageEnd - 2 ? finishPin.to : Infinity;
    scroll = Math.min(y, end);
    const parked = y > end;
    if (parked !== wasParked) {
      wasParked = parked;
      canvas.style.position = parked ? "absolute" : "";
      canvas.style.top = parked ? `${end}px` : "";
    }

    // Camera: low at kick-off, straight down for the run, low again at the goal.
    const kickoff = route.pins.find((p) => p.name === "kickoff");
    const finish = route.pins.find((p) => p.name === "finish");
    const a = kickoff ? 1 - smooth(clamp01((scroll - kickoff.from) / (H * 0.8))) : 0;
    const b = finish ? smooth(clamp01((scroll - finish.from - H * 0.08) / (H * 0.95))) : 0;
    if (kickoff && a !== tilts[0]) setTilt(kickoff.ground, a, CAMERA);
    if (note && a !== tilts[0]) {
      const seenNote = clamp01(a * 2.2 - 1.2);
      note.style.opacity = `${seenNote}`;
      note.style.visibility = seenNote ? "" : "hidden";
    }
    if (finish && b !== tilts[1]) {
      setTilt(finish.ground, b, FINISH);
      busy = true;
    }
    finish?.ground.classList.toggle("is-live", scroll >= finish.from - 1);
    play?.toggleAttribute("data-ready", b > 0.85);
    tilts = [a, b];
    if (b > 0) pose(b, FINISH);
    else pose(a, CAMERA);

    // The ball chases the scroll position on a spring, so it has weight.
    const pull = 90;
    sv += ((scroll - s) * pull - sv * 2 * Math.sqrt(pull) * 0.82) * dt;
    s += sv * dt;
    const lag = H * 0.3;
    if (Math.abs(scroll - s) > lag) s = scroll - Math.sign(scroll - s) * lag;
    if (Math.abs(sv) > 2 || Math.abs(scroll - s) > 0.2) busy = true;
    else s = scroll;

    const at = route.at(s);
    const groundShift = route.ground(s) - route.ground(scroll);
    let [x, yy, z, r] = [at.x, at.y + groundShift, at.z, at.r];

    if (drop < 1.9) {
      const before = bounces;
      drop += dt;
      z += fallHeight(drop) * r;
      bounces = FALL.filter((f) => drop >= f.to).length;
      if (bounces > before && bounces < 4) letters.kick(x, yy, H * 0.55, [0, 900, 380, 160][bounces], scroll);
      busy = true;
    }

    // Try to tackle it: the ball rolls away from the pointer.
    const free = !shot && b < 0.05 && drop >= 1.9;
    let [px, py] = [0, 0];
    if (free && mouse.live && a < 0.3) {
      const dx = x + dodge.x - mouse.x;
      const dy = yy + dodge.y - mouse.y;
      const d = Math.hypot(dx, dy) || 1;
      const reach = r + 46;
      if (d < reach) [px, py] = [(dx / d) * (reach - d) * 60, (dy / d) * (reach - d) * 60];
    }
    dodge.vx += (px - dodge.x * 26 - dodge.vx * 7.5) * dt;
    dodge.vy += (py - dodge.y * 26 - dodge.vy * 7.5) * dt;
    dodge.x += dodge.vx * dt;
    dodge.y += dodge.vy * dt;
    if (Math.abs(dodge.vx) + Math.abs(dodge.vy) > 0.6 || Math.abs(dodge.x) + Math.abs(dodge.y) > 0.4) busy = true;
    x += dodge.x;
    yy += dodge.y;

    // Seen from above, a rising ball would drift towards the edge. Correct for
    // that, so it goes straight up and always sits on its marker.
    const drift = 1 - (z / (CAMERA.distance * H)) * (1 - Math.max(a, b));
    ball.set((x - W / 2) * drift, (H / 2 - yy) * drift, z);
    let ground = new Vector2(ball.x, ball.y - route.ground(scroll));

    // A shot leaves the route, scores, and trots back to the spot.
    if (shot) {
      busy = true;
      flyShot(shot, dt, r);
      if (shot.over) {
        const k = 1 - Math.exp(-3.4 * dt);
        shot.p.lerp(ball, k);
        shot.p.z = r;
        if (shot.p.distanceTo(ball) < 1.5) shot = null;
      }
      if (shot) ball.copy(shot.p);
      ground = new Vector2(ball.x, ball.y - route.ground(scroll));
    }

    // Rolling without slipping: the turn follows from the distance covered.
    if (!Number.isNaN(prev.x)) {
      const dx = ground.x - prev.x;
      const dy = ground.y - prev.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.001) {
        axis.set(-dy / d, dx / d, 0);
        spin.premultiply(turn.setFromAxisAngle(axis, Math.min(d / r, 1.2))).normalize();
      }
    }
    prev.copy(ground);

    // Bounces land on markers with a hop behind or ahead of them.
    const stop = route.stops.findLastIndex((p) => p.s <= s);
    if (stop !== lastStop) {
      const landed = stop > lastStop ? route.stops[stop] : route.stops[lastStop];
      if (lastStop >= 0 && landed?.hop) letters.kick(x, yy, H * 0.35, 260, scroll);
      lastStop = stop;
    }
    for (const p of places) p.el.classList.toggle("hit", s >= p.s - 4);

    tours.forEach((t) => t.show(s));
    const tour = !shot && tours.find((t) => t.world && t.inside(s));
    if (tour) {
      trail.update(s, scroll);
      visit(tour, tour.world!, dt);
      return true;
    }
    if (abroad) comeHome();

    if (shell.update(s, dt, ball, spin, r)) busy = true;
    if (letters.update(ball.x + W / 2, H / 2 - ball.y, r, ball.z - r, scroll, dt)) busy = true;
    trail.update(s, scroll);

    // The sun goes down during the run: shadows start short and end long.
    const day = clamp01(scroll / Math.max(1, finishStop));
    const reach = 0.5 + day * 0.8;
    // The ball runs on the left on wide screens and on the right on phones:
    // shadows always fall away from the words.
    const side = W / H < 0.8 ? 1 : -1;
    const [lx, ly] = [side * reach * 0.92, -reach * 0.62];
    scene.environmentRotation.z = side > 0 ? 1.32 : 0;
    sun.position.set(-lx, -ly, 1).multiplyScalar(1000);
    sun.color.setHSL(0.115 - day * 0.02, 0.5 + day * 0.45, 0.93 - day * 0.13);
    const long = Math.hypot(lx, ly);
    const throwShadow = (m: ReturnType<typeof makeShadow>, wx: number, wy: number, height: number, size: number, alpha: number) => {
      const stretch = Math.sqrt(1 + long * long);
      const blur = 0.05 + Math.min(0.34, (height / size) * 0.05);
      m.position.set(wx + lx * height, wy + ly * height, 0.4);
      m.rotation.z = Math.atan2(ly, lx);
      const scale = size * 2 * 1.6;
      m.scale.set(scale * stretch, scale, 1);
      const u = m.material.uniforms;
      u.uRadius.value = 1 / 1.6;
      u.uBlur.value = blur;
      u.uAlpha.value = alpha * (1 - Math.min(0.72, (height / size) * 0.055));
      m.visible = true;
    };
    throwShadow(cast, ball.x, ball.y, ball.z, r, 0.46);
    const low = Math.max(0, 1 - (ball.z - r) / (r * 0.9));
    contact.visible = low > 0;
    contact.position.set(ball.x + lx * r * 0.25, ball.y + ly * r * 0.25, 0.5);
    contact.scale.setScalar(r * 2.3);
    contact.material.uniforms.uRadius.value = 0.5;
    contact.material.uniforms.uBlur.value = 0.42;
    contact.material.uniforms.uAlpha.value = 0.5 * low;

    goal.group.visible = !!finish && scroll > finish.from - H * 1.1;
    if (goal.group.visible && finish) {
      const pinY = Math.max(0, finish.from - scroll);
      goal.group.position.set(goalAt.x - W / 2, H / 2 - goalAt.y - pinY, 0);
      goal.setSun(lx, ly);
      const local = ball.clone().sub(goal.group.position);
      if (goal.update(Math.min(dt, 1 / 60), local, r)) busy = true;
    }

    renderer.render(scene, camera);
    return busy;
  };

  // ---------------------------------------------------------------- worlds
  let abroad: World | null = null;
  const pointer = new Vector2();
  const rolled = new Vector2();
  const move = { light: sun.position, ball: new Vector3(), roll: new Vector2(), floor: 0 } as Move;
  /** Draws the ball where it is now: on the planet, or among the projects. */
  const visit = (tour: Tour, world: World, dt: number) => {
    const { W, H } = route;
    const { enter, leave } = tour.ends();
    const phase = tour.phase(s);
    const spot = route.at(phase.leaving ? leave : enter);
    Object.assign(move, phase, {
      screen: { W, H, fullH, tall: W / H < 0.8 },
      dt,
      ratio,
      spot: { x: spot.x + dodge.x, y: spot.y + dodge.y, r: spot.r },
      mouse: mouse.live ? pointer.set((mouse.x / W) * 2 - 1, 1 - (mouse.y / fullH) * 2) : null,
    });
    const arriving = abroad !== world;
    if (arriving) {
      abroad?.leave();
      abroad = world;
      root.classList.add("abroad");
      root.dataset.world = tour.name;
      world.scene.add(shell.group, cast, contact);
    }
    world.update(move);
    root.toggleAttribute("data-ink", !!world.ink?.[Math.round(move.leg)]);
    const R = world.ballRadius;
    if (!arriving) {
      const [dx, dy] = [move.roll.x - rolled.x, move.roll.y - rolled.y];
      const d = Math.hypot(dx, dy);
      if (d > 1e-5) spin.premultiply(turn.setFromAxisAngle(axis.set(-dy / d, dx / d, 0), Math.min(d / R, 1.2))).normalize();
    }
    rolled.copy(move.roll);
    shell.update(s, dt, move.ball, spin, R);

    // The page's soft shadow hands over to the real one.
    const soft = 1 - smooth(clamp01(move.k * 5));
    const height = move.ball.z - R;
    cast.visible = contact.visible = soft > 0;
    const lift = Math.max(0, 1 - height / (R * 0.9));
    [cast, contact].forEach((m, i) => {
      const [lx, ly] = [sun.position.x, sun.position.y].map((v) => -v / 1000);
      const reach = i ? R * 0.25 : move.ball.z;
      m.position.set(move.ball.x + lx * reach, move.ball.y + ly * reach, move.floor + 0.01 + i * 0.002);
      m.rotation.z = Math.atan2(ly, lx);
      const size = i ? R * 2.3 : R * 3.2;
      m.scale.set(i ? size : size * Math.sqrt(1 + lx * lx + ly * ly), size, 1);
      m.material.uniforms.uRadius.value = i ? 0.5 : 1 / 1.6;
      m.material.uniforms.uBlur.value = i ? 0.42 : 0.05 + Math.min(0.34, (move.ball.z / R) * 0.05);
      m.material.uniforms.uAlpha.value = soft * (i ? 0.5 * lift : 0.46 * (1 - Math.min(0.72, (move.ball.z / R) * 0.055)));
    });
    const { color, alpha } = world.clear(move);
    renderer.setClearColor(color, alpha);
    renderer.render(world.scene, world.camera);
  };
  const comeHome = () => {
    abroad?.leave();
    abroad = null;
    root.classList.remove("abroad");
    delete root.dataset.world;
    root.removeAttribute("data-ink");
    floor.add(shell.group, cast, contact);
    renderer.setClearColor(0, 0);
    prev.set(NaN, NaN);
  };

  /** Fetches the worlds once the page is running, and draws everything in them
   * once, unseen, so nothing stutters on the way in. */
  const explore = async () => {
    const pause = () => new Promise<void>((done) => (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 60)))(() => done(), { timeout: 600 }));
    const { buildWorld } = await import("./worlds");
    for (const [i, tour] of tours.entries()) {
      await pause();
      if (gone) return;
      const world = buildWorld(tour.name, worldEls[i], tour.name === "track" ? surroundings(renderer, true) : scene.environment!);
      // The ball looks different in this light, so it is prepared as well.
      const guest = shell.group.clone();
      guest.traverse((o) => (o.visible = true));
      world.scene.add(guest);
      await renderer.compileAsync(world.scene, world.camera);
      const culled: Object3D[] = [];
      world.scene.traverse((o) => o.frustumCulled && culled.push(o) && (o.frustumCulled = false));
      for (const one of world.all) {
        await pause();
        if (gone) return;
        world.all.forEach((stop) => stop.forEach((o) => (o.visible = stop === one)));
        renderer.render(world.scene, world.camera);
        frame(0);
      }
      guest.removeFromParent();
      culled.forEach((o) => (o.frustumCulled = true));
      tour.world = world;
      wake();
    }
  };

  // ---------------------------------------------------------------- shooting
  const gravity = () => goal.size.h * 9;
  const flyShot = (k: Shot, dt: number, r: number) => {
    if (k.over) return;
    k.age += dt;
    const g = goal.group.position;
    const { w, h, d, bar } = goal.size;
    const wasOut = k.p.y < g.y;
    k.v.x += k.bend * dt;
    k.v.z -= gravity() * dt;
    k.p.addScaledVector(k.v, dt);
    if (k.p.z < r) {
      k.p.z = r;
      k.v.z = Math.abs(k.v.z) > h * 0.5 ? -k.v.z * 0.45 : 0;
      k.v.x *= 1 - 1.2 * dt;
      k.v.y *= 1 - 1.2 * dt;
    }
    if (wasOut && k.p.y >= g.y) {
      k.bend = 0;
      const lx = Math.abs(k.p.x - g.x);
      const post = Math.abs(lx - (w / 2 + bar)) < r * 0.8 && k.p.z < h + r;
      const cross = Math.abs(k.p.z - (h + bar)) < r * 0.75 && lx < w / 2 + r;
      if (post || cross) {
        k.p.y = g.y - 1;
        k.v.y *= -0.45;
        if (cross) k.v.z = Math.abs(k.v.z) * 0.6;
        report("Off the woodwork. Again?");
      } else if (lx < w / 2 && k.p.z < h) {
        k.scored = true;
        goals++;
        report(goals === 1 ? "Goal!" : `${goals} goals.`);
      } else report("Wide. Again?");
    }
    if (k.scored) {
      // The net takes the pace off and holds the ball in.
      const depth = d * (1.12 - 0.62 * clamp01(k.p.z / h));
      const over = k.p.y - (g.y + depth - r);
      if (over > 0) {
        k.v.y -= over * 150 * dt + k.v.y * 9 * dt;
        k.v.x *= 1 - 5 * dt;
      }
      const wall = w / 2 - r;
      if (Math.abs(k.p.x - g.x) > wall) {
        k.p.x = g.x + Math.sign(k.p.x - g.x) * wall;
        k.v.x *= -0.2;
      }
    }
    if (k.age > (k.scored ? 2.3 : 1.7)) {
      k.over = true;
      k.v.set(0, 0, 0);
    }
  };

  const report = (text: string) =>
    document.dispatchEvent(new CustomEvent("run:score", { detail: { text, goals } }));

  /** Shoots at a point of the goal: x -1..1 across, z 0..1 up. */
  const shoot = (x: number, z: number) => {
    if (shot && !shot.over) return;
    const g = goal.group.position;
    const { w, h } = goal.size;
    const target = new Vector3(g.x + (x * w) / 2, g.y, Math.max(ball.z, z * h));
    // A left winger's finish: it starts wide and bends back in.
    const side = Math.sign(target.x - ball.x) || 1;
    shot = kickTo(ball, target, gravity(), 0.72, -side * w * 1.5);
    goal.wake();
    letters.kick(ball.x + route.W / 2, route.H / 2 - ball.y, route.H * 0.3, 200, scroll);
    wake();
  };

  const ray = new Raycaster();
  const wall = new Plane();
  const hit = new Vector3();
  /** Where a tap meets the goal, or null when it is nowhere near. */
  const aim = (cx: number, cy: number) => {
    if (tilts[1] < 0.6) return null;
    scene.updateMatrixWorld();
    ray.setFromCamera(new Vector2((cx / route.W) * 2 - 1, 1 - (cy / fullH) * 2), camera);
    const normal = new Vector3(0, -1, 0).transformDirection(goal.group.matrixWorld);
    wall.setFromNormalAndCoplanarPoint(normal, goal.group.getWorldPosition(new Vector3()));
    if (!ray.ray.intersectPlane(wall, hit)) return null;
    goal.group.worldToLocal(hit);
    const { w, h } = goal.size;
    const [gx, gz] = [hit.x / (w / 2), hit.z / h];
    return Math.abs(gx) < 1.25 && gz > -0.15 && gz < 1.35 ? { x: gx, z: gz } : null;
  };

  // ---------------------------------------------------------------- loop
  let raf = 0;
  let last = 0;
  let quiet = 0;
  let gone = false;
  let ready = false;
  let slow = 0;
  const tick = (t: number) => {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    // Long frames are cut into short steps, so springs stay calm.
    const busy = frame(dt);
    quiet = busy ? 0 : quiet + 1;
    if (busy && dt > 0.024) slow++;
    else slow = Math.max(0, slow - 0.5);
    if (slow > 45 && ratio > 1) {
      ratio = Math.max(1, ratio - 0.5);
      renderer.setPixelRatio(ratio);
      renderer.setSize(route.W, fullH, false);
      slow = 0;
    }
    if (quiet > 20) {
      raf = 0;
      last = 0;
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  const wake = () => {
    quiet = 0;
    if (!raf && ready && !gone && !document.hidden) raf = requestAnimationFrame(tick);
  };

  measure();
  if (scroll > 40) drop = 9; // arriving in the middle of the page
  addEventListener("scroll", wake, { passive: true });
  addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      [mouse.x, mouse.y, mouse.live] = [e.clientX, e.clientY, true];
      const near = Math.hypot(ball.x + route.W / 2 - e.clientX, route.H / 2 - ball.y - e.clientY) < R * 3;
      if (near) wake();
      if (tilts[1] > 0.6) canvas.parentElement!.toggleAttribute("data-aim", !!aim(e.clientX, e.clientY));
    },
    { passive: true },
  );
  document.addEventListener("pointerleave", () => (mouse.live = false));
  addEventListener("click", (e) => {
    if ((e.target as Element).closest("a, button, input, textarea, label, form")) return;
    const at = wasParked ? null : aim(e.clientX, e.clientY);
    if (at) shoot(at.x, at.z);
  });
  document.addEventListener("run:shoot", () => shoot((Math.random() < 0.5 ? -1 : 1) * (0.62 + Math.random() * 0.2), 0.62 + Math.random() * 0.2));
  document.addEventListener("visibilitychange", wake);

  let size = `${root.clientWidth}`;
  let height = 0;
  const relayout = () => {
    if (gone) return;
    // Phones resize the window when the address bar moves: only the page's
    // own size counts.
    const next = `${root.clientWidth}`;
    if (next === size && Math.abs(field.offsetHeight - height) < 2) return;
    size = next;
    height = field.offsetHeight;
    prev.set(NaN, NaN);
    tilts = [-1, -1];
    measure();
    wake();
  };
  height = field.offsetHeight;
  new ResizeObserver(relayout).observe(field);
  addEventListener("resize", relayout);
  document.fonts?.ready.then(() => {
    height = 0;
    relayout();
  });

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    gone = true;
    // Leave the page flat and complete, as if the ball had never been there.
    route.pins.forEach(({ ground }) => {
      ground.classList.remove("is-tilted", "is-live");
      ground.style.transform = "";
    });
    if (note) note.style.opacity = note.style.visibility = "";
    letters.reset();
    tours.forEach((t) => t.reset());
    trail.remove();
    canvas.remove();
    root.classList.remove("run", "abroad");
  });

  // Every material is prepared before the ball drops, so nothing stutters when
  // the goal appears.
  goal.group.visible = true;
  void renderer.compileAsync(scene, camera).then(() => {
    ready = true;
    wake();
    explore().catch((error) => console.warn("The ball stays on the page:", error));
  });
  return { shoot };
};
