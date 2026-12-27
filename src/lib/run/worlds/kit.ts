// Building blocks for the 3D worlds: one set of materials and a few shapes.
// Models are built standing up (y is up, z points at the viewer).
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
  type MeshPhysicalMaterialParameters,
  type Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type Three = [number, number, number];

/** How far a world has dissolved into the page: shared by all its materials. */
export interface Fade {
  /** 1: the ground is the page itself. */
  uFlat: { value: number };
  /** The world is only seen through a round hole: centre and radius in pixels. */
  uHole: { value: [number, number, number] };
  /** Screen edge kept free for words: xy a point, zw the direction (in pixels). */
  uWords: { value: [number, number, number, number] };
  /** What is behind the words: nothing (the page), or a colour. */
  uBack: { value: [number, number, number, number] };
}
export const createFade = (): Fade => ({
  uFlat: { value: 1 },
  uHole: { value: [0, 0, 1e5] },
  uWords: { value: [0, 0, 0, 0] },
  uBack: { value: [0, 0, 0, 0] },
});

/** Lets a material dissolve into the page. */
export const dissolve = <T extends Material>(material: T, fade: Fade, ground = false): T => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, fade);
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform float uFlat; uniform vec3 uHole; uniform vec4 uWords, uBack;\nvoid main() {")
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        float gone = smoothstep(uHole.z - 1., uHole.z + 1., distance(gl_FragCoord.xy, uHole.xy));
        gone = max(gone, ${ground ? "uFlat" : "0."});
        gl_FragColor *= 1. - gone;
        if (uWords.z != 0. || uWords.w != 0.) gl_FragColor = mix(gl_FragColor, uBack, smoothstep(0., 1., dot(gl_FragCoord.xy - uWords.xy, uWords.zw)));`,
      );
  };
  material.customProgramCacheKey = () => `dissolve${ground}`;
  return material;
};

export const createKit = (fade: Fade) => {
  const mat = (color: string, o: MeshPhysicalMaterialParameters = {}) =>
    dissolve(new MeshPhysicalMaterial({ color, roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.3, ...o }), fade);
  const glow = (color: string, power = 1) => mat("#000000", { emissive: color, emissiveIntensity: power, clearcoat: 0 });
  const m = {
    white: mat("#f6f4ec"),
    paper: mat("#efece0", { roughness: 0.8, clearcoat: 0 }),
    black: mat("#0e1411", { roughness: 0.36, clearcoat: 0.7 }),
    green: mat("#0a8c48"),
    deep: mat("#005c31"),
    leaf: mat("#12a058", { side: DoubleSide, roughness: 0.55, clearcoat: 0 }),
    yellow: mat("#ffbf1f"),
    red: mat("#d8141f"),
    grey: mat("#8b948e"),
    stone: mat("#dcd8cc", { roughness: 0.9, clearcoat: 0 }),
    wood: mat("#a8683a", { roughness: 0.75, clearcoat: 0 }),
    pink: mat("#f3a6a0"),
    gold: mat("#ffc648", { metalness: 1, roughness: 0.24, clearcoat: 0 }),
    silver: mat("#eef1f3", { metalness: 1, roughness: 0.24, clearcoat: 0 }),
    glass: mat("#dff3ea", { roughness: 0.05, transparent: true, opacity: 0.24, clearcoat: 1 }),
    pane: mat("#17332a", { roughness: 0.08, clearcoat: 1 }),
    lamp: glow("#ffd257", 1.5),
    light: glow("#ffffff", 0.95),
    line: glow("#dfe9e2", 0.7),
  };
  /** A flat print made with 2D canvas. */
  const print = (w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [w, h];
    draw(canvas.getContext("2d")!, w, h);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    return mat("#ffffff", { map });
  };
  return { ...m, mat, glow, print };
};
export type Kit = ReturnType<typeof createKit>;

export const letters = (c: CanvasRenderingContext2D, px: number, weight = 900) => {
  c.font = `${weight} ${px}px "Archivo Variable", Arial, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
};

export const add = <T extends Object3D>(parent: Object3D, child: T, at: Three = [0, 0, 0], turn: Three = [0, 0, 0]): T => {
  child.position.set(...at);
  child.rotation.set(...turn);
  parent.add(child);
  return child;
};
export const put = (p: Object3D, shape: BufferGeometry, look: Material | Material[], at?: Three, turn?: Three, scale: number | Three = 1) => {
  const mesh = add(p, new Mesh(shape, look), at, turn);
  if (typeof scale === "number") mesh.scale.setScalar(scale);
  else mesh.scale.set(...scale);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};
export const group = (p: Object3D, at?: Three, turn?: Three, scale = 1) => {
  const g = add(p, new Group(), at, turn);
  g.scale.setScalar(scale);
  return g;
};

export const box = (w: number, h: number, d: number, r = 0.08) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const slab = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
export const cyl = (top: number, bottom: number, h: number, n = 40) => new CylinderGeometry(top, bottom, h, n);
export const orb = (r: number, n = 32) => new SphereGeometry(r, n, Math.round(n * 0.7));
export const ring = (R: number, r: number, n = 72) => new TorusGeometry(R, r, 14, n);
export const pill = (r: number, l: number) => new CapsuleGeometry(r, l, 8, 24);
export const lathe = (points: [number, number][], n = 56) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), n);
export const curve = (points: Three[], closed = false) => new CatmullRomCurve3(points.map((p) => new Vector3(...p)), closed, "centripetal");
export const tube = (points: Three[] | CatmullRomCurve3, r: number, n = 80, closed = false, sides = 10) =>
  new TubeGeometry(Array.isArray(points) ? curve(points, closed) : points, n, r, sides, closed);
export const extrude = (shape: Shape, depth: number, bevel = 0.04) =>
  new ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 24 });
export const outline = (points: [number, number][]) => new Shape(points.map(([x, y]) => new Vector2(x, y)));

export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const ramp = (t: number, a: number, b: number) => smooth(clamp01((t - a) / (b - a)));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Overshoots a little, then settles. */
export const spring = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2);
export const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
/** Height of a ball bouncing between two landings, t from 0 to 1. */
export const arc = (t: number) => 4 * t * (1 - t);

/** A small robot. Used by Codoh's team and as the waiter. */
export const robot = (k: Kit, body: Material, face: "dots" | "prompt" | "happy") => {
  const g = new Group();
  for (const s of [-1, 1]) {
    put(g, pill(0.15, 0.16), k.black, [s * 0.27, 0.24, 0]);
    put(g, box(0.36, 0.17, 0.5), k.black, [s * 0.27, 0.09, 0.06]);
  }
  put(g, box(1.06, 0.98, 0.8, 0.26), body, [0, 0.92, 0]);
  const head = group(g, [0, 1.98, 0]);
  put(head, box(1.4, 1, 1, 0.32), body);
  put(head, cyl(0.17, 0.17, 0.2), k.black, [0, -0.55, 0]);
  put(head, box(1.12, 0.7, 0.2, 0.09), k.black, [0, 0, 0.44]);
  for (const s of [-1, 1]) {
    put(head, cyl(0.17, 0.17, 0.16), k.gold, [s * 0.73, 0, 0], [0, 0, Math.PI / 2]);
    if (face === "dots") put(head, pill(0.07, 0.13), k.lamp, [s * 0.24, 0, 0.54]);
    if (face === "happy") {
      const smile = Array.from({ length: 9 }, (_, i): Three => [s * 0.25 + 0.13 * Math.cos((Math.PI * i) / 8), -0.05 + 0.13 * Math.sin((Math.PI * i) / 8), 0.55]);
      put(head, tube(smile, 0.034, 20), k.lamp);
    }
  }
  if (face === "prompt") {
    put(head, box(0.28, 0.07, 0.05, 0.02), k.lamp, [-0.25, 0.08, 0.545], [0, 0, -0.75]);
    put(head, box(0.28, 0.07, 0.05, 0.02), k.lamp, [-0.25, -0.09, 0.545], [0, 0, 0.75]);
    put(head, box(0.34, 0.07, 0.05, 0.02), k.lamp, [0.18, -0.17, 0.545]);
  }
  put(head, cyl(0.028, 0.028, 0.34, 10), k.black, [0, 0.64, 0]);
  put(head, orb(0.1, 20), k.gold, [0, 0.85, 0]);
  const arms = [-1, 1].map((s) => {
    const arm = group(g, [s * 0.52, 1.2, 0]);
    put(arm, tube([[0, 0, 0], [s * 0.3, -0.14, 0.12], [s * 0.24, -0.34, 0.36]], 0.1, 16), k.black);
    put(arm, orb(0.17, 20), body, [s * 0.24, -0.36, 0.4]);
    return arm;
  });
  return { g, head, arms };
};
export const tree = (p: Object3D, k: Kit, at: Three, size = 1) => {
  const g = group(p, at, [0, 0, 0], size);
  put(g, cyl(0.06, 0.08, 0.5, 12), k.wood, [0, 0.2, 0]);
  put(g, lathe([[0, 0], [0.44, 0.02], [0.48, 0.1], [0.3, 0.6], [0.09, 1.12], [0, 1.16]], 28), k.green, [0, 0.34, 0]);
  return g;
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
export const palm = (p: Object3D, k: Kit, size = 1) => {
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
