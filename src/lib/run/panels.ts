// A football is a truncated icosahedron: 12 pentagons and 20 hexagons. Each
// panel is its own piece of leather, so the ball can be taken apart.
import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector2, Vector3 } from "three";

export interface Seat {
  kind: "hex" | "pent";
  /** Centre of the panel on a ball of radius 1. */
  position: Vector3;
  /** Local z points out of the ball, local x at a corner. */
  quaternion: Quaternion;
}

const EDGE = 0.4035482; // edge length on a ball of radius 1
export const HEX_RADIUS = EDGE;
const PENT_RADIUS = EDGE / (2 * Math.sin(Math.PI / 5));

const icosahedron = () => {
  const p = (1 + Math.sqrt(5)) / 2;
  const v = [
    [-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0],
    [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p],
    [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1],
  ].map(([x, y, z]) => new Vector3(x, y, z));
  const near = (a: Vector3, b: Vector3) => a !== b && a.distanceTo(b) < 2.01;
  return { v, near };
};

/** Where all 32 panels sit. */
export const seats = (): Seat[] => {
  const { v, near } = icosahedron();
  const third = (a: Vector3, b: Vector3) => a.clone().lerp(b, 1 / 3).normalize();
  const seat = (kind: Seat["kind"], normal: Vector3, corner: Vector3): Seat => {
    const z = normal.clone().normalize();
    const x = corner.clone().addScaledVector(z, -corner.dot(z)).normalize();
    const y = new Vector3().crossVectors(z, x);
    return {
      kind,
      position: z.clone(),
      quaternion: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z)),
    };
  };
  const out: Seat[] = [];
  for (const a of v) out.push(seat("pent", a, third(a, v.find((b) => near(a, b))!)));
  for (let i = 0; i < 12; i++)
    for (let j = i + 1; j < 12; j++)
      for (let k = j + 1; k < 12; k++)
        if (near(v[i], v[j]) && near(v[j], v[k]) && near(v[i], v[k]))
          out.push(seat("hex", v[i].clone().add(v[j]).add(v[k]), third(v[i], v[j])));
  return out;
};

// The outline of a panel: straight seams and small rounded corners.
const outline = (sides: number, radius: number) => {
  const corner = (i: number) =>
    new Vector2(Math.cos((i / sides) * 2 * Math.PI), Math.sin((i / sides) * 2 * Math.PI)).multiplyScalar(radius);
  const cut = 0.13;
  const pts: Vector2[] = [];
  for (let i = 0; i < sides; i++) {
    const [a, b, c] = [corner(i - 1), corner(i), corner(i + 1)];
    const from = b.clone().lerp(a, cut);
    const to = b.clone().lerp(c, cut);
    for (let s = 0; s <= 4; s++) {
      const t = s / 4;
      pts.push(
        from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(to, t ** 2),
      );
    }
    const next = c.clone().lerp(b, cut);
    for (let s = 1; s < 7; s++) pts.push(to.clone().lerp(next, s / 7));
  }
  return pts;
};

const RINGS = [0, 0.22, 0.42, 0.6, 0.74, 0.84, 0.905, 0.95, 0.98, 1];
const GAP = 0.986;
const THICK = 0.05;

/**
 * One panel, centred on its own middle. The base shape curves with the ball;
 * morph target 0 is the same panel lying flat.
 * Groups: 0 leather, 1 the inside, 2 the cut edge.
 */
export const panelGeometry = (kind: Seat["kind"]) => {
  const sides = kind === "hex" ? 6 : 5;
  const radius = kind === "hex" ? HEX_RADIUS : PENT_RADIUS;
  const height = Math.sqrt(1 - radius * radius);
  const rim = outline(sides, radius * GAP);
  const n = rim.length;

  const curved: number[] = [];
  const flat: number[] = [];
  const uv: number[] = [];
  const shade: number[] = [];
  const index: number[] = [];
  const groups: [number, number, number][] = [];

  // Leather dips into the seam near the edge.
  const dip = (t: number) => 0.042 * Math.max(0, (t - 0.72) / 0.28) ** 2.4;
  const at = new Vector3();
  const point = (p: Vector2, t: number, r: number, z: number, dark: number) => {
    at.set(p.x * t, p.y * t, height).normalize().multiplyScalar(r);
    curved.push(at.x, at.y, at.z - 1);
    flat.push(p.x * t, p.y * t, z);
    uv.push(0.5 - (p.x * t) / (2 * radius), 0.5 + (p.y * t) / (Math.sqrt(3) * radius));
    shade.push(dark, dark, dark);
  };

  const cap = (inside: boolean) => {
    const base = curved.length / 3;
    const start = index.length;
    RINGS.forEach((t, r) =>
      rim.forEach((p) =>
        inside
          ? point(p, t, 1 - THICK - dip(1) * 0.2, -THICK, 1)
          : point(p, t, 1 - dip(t), 0.012 - dip(t) * 0.6, 1 - 0.6 * Math.max(0, (t - 0.9) / 0.1) ** 1.5),
      ),
    );
    for (let r = 0; r < RINGS.length - 1; r++)
      for (let i = 0; i < n; i++) {
        const a = base + r * n + i;
        const b = base + r * n + ((i + 1) % n);
        const c = a + n;
        const d = b + n;
        if (inside) index.push(a, d, c, a, b, d);
        else index.push(a, c, d, a, d, b);
      }
    groups.push([start, index.length - start, inside ? 1 : 0]);
  };
  cap(false);
  cap(true);

  const base = curved.length / 3;
  const start = index.length;
  rim.forEach((p) => point(p, 1, 1 - dip(1), 0.012 - dip(1) * 0.6, 0.4));
  rim.forEach((p) => point(p, 1, 1 - THICK - dip(1) * 0.2, -THICK, 0.4));
  for (let i = 0; i < n; i++) {
    const a = base + i;
    const b = base + ((i + 1) % n);
    index.push(a, a + n, b + n, a, b + n, b);
  }
  groups.push([start, index.length - start, 2]);

  // Both shapes need their own normals.
  const normals = (positions: number[]) => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    // The first ring is a single point stored many times: share its normal.
    const normal = g.getAttribute("normal") as BufferAttribute;
    [0, RINGS.length * n].forEach((from, inside) => {
      for (let i = 0; i < n; i++) normal.setXYZ(from + i, 0, 0, inside ? -1 : 1);
    });
    return normal;
  };

  const geometry = new BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(curved), 3));
  geometry.setAttribute("normal", normals(curved));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(shade), 3));
  geometry.morphAttributes.position = [new BufferAttribute(new Float32Array(flat), 3)];
  geometry.morphAttributes.normal = [normals(flat)];
  groups.forEach(([a, b, m]) => geometry.addGroup(a, b, m));
  return geometry;
};
