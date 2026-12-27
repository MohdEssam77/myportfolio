// Experience: the pitch curls up into a small planet, and the ball rolls
// around it from job to job.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Mesh, PlaneGeometry, Points,
  PointsMaterial, Quaternion, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, TubeGeometry,
  Curve, Matrix4, Vector3, type Texture,
} from "three";
import { arc, clamp01, createFade, createKit, dissolve, group, mix, orb, pill, put, ramp, random, ring, smooth, spring, tree } from "./kit";
import { fallback, PLACES } from "./places";
import { createSun, createView, shine, type Shot } from "./view";
import type { Move, World } from "./types";

const R = 8.6;
const BALL = 0.62;
export const NIGHT = "#03160d";

export interface Stop {
  scene?: string;
  label: string;
}

export const createPlanet = (stops: Stop[], environment: Texture): World => {
  const scene = new Scene();
  scene.environment = environment;
  scene.environmentIntensity = 0.62;
  const fade = createFade();
  const k = createKit(fade);
  const { camera, aim } = createView();
  const sun = createSun(11);
  scene.add(sun, sun.target);

  const planet = new Group();
  scene.add(planet);
  // Mown stripes run around it like the segments of an orange.
  const stripes = document.createElement("canvas");
  stripes.width = 64;
  stripes.height = 4;
  const c = stripes.getContext("2d")!;
  c.fillStyle = "#0b8a49";
  c.fillRect(0, 0, 32, 4);
  c.fillStyle = "#097a40";
  c.fillRect(32, 0, 32, 4);
  const map = new CanvasTexture(stripes);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.repeat.x = 15;
  map.anisotropy = 8;
  const grass = dissolve(k.mat("#ffffff", { map, roughness: 0.85, clearcoat: 0 }), fade, true);
  const globe = put(planet, new SphereGeometry(R, 160, 96), grass);
  globe.castShadow = false;

  const STEP = (Math.PI * 2) / Math.max(3, stops.length);
  const X = new Vector3();
  const Y = new Vector3();
  const Z = new Vector3();
  const basis = new Matrix4();
  /** Stands a group on the surface. */
  const plant = (angle: number, a: number, b: number, turn: number, height = 0) => {
    const g = new Group();
    const [u, v] = [angle + a / R, b / R];
    Y.set(Math.sin(u) * Math.cos(v), -Math.sin(v), Math.cos(u) * Math.cos(v));
    X.set(Math.cos(u), 0, -Math.sin(u));
    Z.crossVectors(X, Y);
    X.crossVectors(Y, Z);
    g.quaternion.setFromRotationMatrix(basis.makeBasis(X, Y, Z)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn));
    g.position.copy(Y).multiplyScalar(R - 0.03 + height);
    planet.add(g);
    return g;
  };

  const places = stops.map((stop, i) => {
    const parts: { g: Group; delay: number; size: number }[] = [];
    const on = (a: number, b: number, turn = 0, size = 1) => {
      const g = plant(i * STEP, a, b, turn);
      parts.push({ g, delay: (a + 5) * 0.055 + (b > 0 ? 0.12 : 0), size });
      return g;
    };
    const run = (PLACES[stop.scene ?? ""] ?? fallback)(k, on, stop.label);
    return { parts, run, open: 0, t: 0 };
  });

  // Trees and hills between the jobs.
  const wild = new Group();
  planet.add(wild);
  const decor: { g: Group; size: number }[] = [];
  const rnd = random(11);
  for (let i = 0; i < Math.max(3, stops.length); i++)
    for (let j = 0; j < 9; j++) {
      const side = j % 3 ? -1 : 1;
      const a = (i + 0.5) * STEP + (rnd() - 0.5) * STEP * 0.3;
      const g = plant(a, 0, side * (1.7 + rnd() * 3.2), 0);
      tree(g, k, [0, 0, 0], 0.8 + rnd() * 0.9);
      decor.push({ g, size: 1 });
    }
  const clouds = Array.from({ length: 6 }, (_, i) => {
    const g = plant(i * 1.05 + 0.4, 0, -3.6 + (i % 3) * 1.1, 0, 5.2 + (i % 2) * 0.9);
    [[-0.8, 0, 0.5], [0, 0.22, 0.75], [0.85, 0.02, 0.55], [0.3, -0.08, 0.6]].forEach(([x, y, r]) => (put(g, orb(r, 24), k.white, [x, y, 0], [0, 0, 0], [1, 0.72, 0.8]).receiveShadow = false));
    decor.push({ g, size: 0.7 });
    return g;
  });

  // The line the ball leaves.
  class Equator extends Curve<Vector3> {
    getPoint(t: number, out = new Vector3()) {
      const a = -STEP / 2 + t * Math.PI * 2;
      return out.set(Math.sin(a) * (R + 0.012), 0, Math.cos(a) * (R + 0.012));
    }
  }
  const line = put(planet, new TubeGeometry(new Equator(), 360, 0.055, 6, false), k.light);
  line.castShadow = false;
  const lineCount = line.geometry.index!.count;

  // The sky: stars, a golden moon and a rim of light.
  const n = 420;
  const at = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) at.set([(rnd() - 0.5) * 150, 45 + rnd() * 50, (rnd() - 0.4) * 90], i * 3);
  const starShape = new BufferGeometry();
  starShape.setAttribute("position", new BufferAttribute(at, 3));
  const starLook = new PointsMaterial({ color: "#e9fff3", size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false });
  // None behind the words.
  starLook.onBeforeCompile = (shader) => {
    shader.uniforms.uWords = fade.uWords;
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform vec4 uWords;\nvoid main() {")
      .replace("#include <premultiplied_alpha_fragment>", "gl_FragColor.a *= 1. - smoothstep(0., 1., dot(gl_FragCoord.xy - uWords.xy, uWords.zw));");
  };
  const stars = new Points(starShape, starLook);
  scene.add(stars);
  const halo = new Mesh(
    new PlaneGeometry(R * 4.4, R * 4.4),
    new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uK: { value: 0 } },
      vertexShader: "varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `varying vec2 p; uniform float uK; void main(){ float d = length(p) / ${R.toFixed(2)}; float a = pow(max(0., 1. - (d - .98) / .75), 3.); gl_FragColor = vec4(vec3(.1, .62, .34) * a * uK, a * uK); }`,
    }),
  );
  halo.rotation.x = Math.PI / 2;
  scene.add(halo);
  const moon = group(scene);
  put(moon, orb(1.5, 48), k.mat("#ffc93c", { emissive: "#5a3a00", clearcoat: 0, roughness: 0.6 }));
  put(moon, ring(2.5, 0.05, 120), k.light, [0, 0, 0], [1.25, 0.3, 0]);
  const probe = put(moon, pill(0.12, 0.2), k.white);

  const ball = new Vector3(0, 0, BALL);
  const shot: Shot = { target: new Vector3(), size: 17, pitch: 13, yaw: 0, shift: [0, 0] };
  const night = new Color(NIGHT).convertLinearToSRGB();
  let clock = 0;

  const update = (m: Move) => {
    const { screen, dt, k: inside, u } = m;
    clock += dt;
    fade.uFlat.value = 1 - ramp(inside, 0.12, 0.62);
    // Halfway round to the first job on the way in, and off again on the way out.
    const angle = (u < 0 ? u / 2 : u > places.length - 1 ? places.length - 1 + (u - places.length + 1) / 2 : u) * STEP;
    planet.rotation.y = -angle;
    planet.position.z = -R;
    line.geometry.setDrawRange(0, Math.floor((lineCount * clamp01((angle + STEP / 2) / (Math.PI * 2))) / 36) * 36);
    line.visible = inside > 0.02;

    places.forEach((p, i) => {
      const near = Math.abs(u - i) < 0.46 && inside > 0.42;
      p.open = clamp01(p.open + (near ? dt / 1.5 : -dt / 0.5));
      if (p.open > 0) {
        p.t += dt;
        p.run(p.t, p.open);
      } else p.t = 0;
      p.parts.forEach(({ g, delay, size }) => {
        const s = near ? spring(clamp01((p.open * 1.5 - delay) / 0.55)) : smooth(p.open);
        g.visible = s > 0.002;
        g.scale.setScalar(Math.max(0.001, s * size));
      });
    });
    const grown = ramp(inside, 0.4, 0.95);
    decor.forEach(({ g, size }, i) => {
      g.visible = grown > 0.002;
      g.scale.setScalar(Math.max(0.001, size * spring(clamp01(grown * 1.6 - (i % 7) * 0.09))));
    });
    clouds.forEach((g, i) => g.children.forEach((o) => (o.position.z = Math.sin(clock * 0.5 + i) * 0.15)));

    // Out into space, then in close on the job.
    const away = arc(clamp01(inside)) * (inside < 1 ? 1 : 0);
    const { tall } = screen;
    shot.size = (tall ? 24 : 15.4 * Math.max(1, (1.5 * screen.H) / screen.W)) + away * 16;
    shot.pitch = 14 + Math.sin(u * Math.PI) ** 2 * 8;
    shot.yaw = Math.sin(clock * 0.25) * 1.5;
    shot.target.set(0, 0, tall ? 1.6 : 0.6);
    shot.shift = tall ? [0, 0.34] : [0.42, -0.06];
    aim(screen, shot, m.spot, ball, BALL, smooth(inside));

    moon.position.set(tall ? -4.5 : -11, 16, 7.4 + Math.sin(clock * 0.3) * 0.3);
    moon.visible = inside > 0.3;
    moon.scale.setScalar(Math.max(0.001, ramp(inside, 0.3, 0.9)) * (tall ? 0.55 : 0.8));
    moon.rotation.z = clock * 0.12;
    probe.position.set(Math.cos(clock) * 2.5, Math.sin(clock) * 2.5 * 0.33, Math.sin(clock) * 2.4);
    halo.position.set(0, 5, -R);
    (halo.material as ShaderMaterial).uniforms.uK.value = ramp(inside, 0.35, 0.9);
    starLook.opacity = ramp(inside, 0.35, 0.9) * 0.85;
    stars.rotation.y = -angle * 0.12;
    shine(sun, m.light, 9, -7, 15, smooth(inside));

    // Words sit in the dark: the planet fades out under them.
    const ratio = m.ratio;
    const words = m.words;
    fade.uBack.value = [night.r, night.g, night.b, 1];
    fade.uWords.value = tall
      ? [0, mix(-0.2, 0.5, words) * screen.H * ratio, 0, -1 / (0.13 * screen.H * ratio)]
      : [mix(-0.25, 0.43, words) * screen.W * ratio, 0, -1 / (0.14 * screen.W * ratio), 0];
    m.ball.copy(ball);
    m.floor = 0;
    m.roll.set(angle * R, 0);
    return true;
  };

  return {
    scene, camera, update, ballRadius: BALL,
    leave: () => {},
    clear: (m) => ({ color: NIGHT, alpha: ramp(m.k, 0.12, 0.62) }),
    all: places.map((p) => p.parts.map((x) => x.g)),
  };
};
