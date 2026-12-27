// The goal at the end of the page: a frame, a net that behaves like cloth, and
// the flight of a shot.
import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Vector3,
} from "three";

const COLS = 40;
const ROWS = 22;

export const createGoal = () => {
  const group = new Group();
  const frame = new Group();
  const shade = new Group();
  group.add(shade, frame);
  const white = new MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.35, clearcoat: 0.6 });
  const dark = new MeshBasicMaterial({ color: "#00331a", transparent: true, opacity: 0.32, depthWrite: false });

  let [w, h, d, bar] = [1, 1, 1, 1];
  const n = COLS * ROWS;
  const now = new Float32Array(n * 3);
  const old = new Float32Array(n * 3);
  const rest = new Float32Array(n * 3);
  const free = new Uint8Array(n);
  const links: number[] = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      if (c < COLS - 1) links.push(i, i + 1);
      if (r < ROWS - 1) links.push(i, i + COLS);
    }
  const lengths = new Float32Array(links.length / 2);

  const net = new BufferGeometry();
  const position = new BufferAttribute(now, 3).setUsage(DynamicDrawUsage);
  net.setAttribute("position", position);
  net.setIndex(links);
  const lines = new LineSegments(net, new LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.62 }));
  lines.frustumCulled = false;
  const sides = new LineSegments(new BufferGeometry(), lines.material);
  sides.frustumCulled = false;
  group.add(lines, sides);

  // The sheet runs from the crossbar over the roof and down to the ground.
  const sheet = (u: number, v: number, out: Vector3) => {
    const roof = 0.36;
    const x = (u - 0.5) * w;
    if (v < 0.24) return out.set(x, (v / 0.24) * d * roof, h * (1 - 0.02 * (v / 0.24)));
    const t = (v - 0.24) / 0.76;
    return out.set(x, d * (roof + (1 - roof) * t), h * 0.98 * (1 - t));
  };

  const setSize = (width: number, height: number, depth: number) => {
    [w, h, d] = [width, height, depth];
    bar = Math.max(3, width * 0.011);
    frame.clear();
    shade.clear();
    const add = (length: number, x: number, z: number, lying: boolean, r = bar, y = 0) => {
      const post = new Mesh(new CylinderGeometry(r, r, length, 20), white);
      if (lying) post.rotation.z = Math.PI / 2;
      else post.rotation.x = Math.PI / 2;
      post.position.set(x, y, z);
      post.updateMatrix();
      frame.add(post);
      const flat = new Mesh(post.geometry, dark);
      flat.matrixAutoUpdate = false;
      flat.userData.base = post.matrix.clone();
      shade.add(flat);
    };
    add(h + bar, -w / 2 - bar, h / 2, false);
    add(h + bar, w / 2 + bar, h / 2, false);
    add(w + bar * 4, 0, h + bar, true);
    add(w, 0, bar * 0.5, true, bar * 0.45, d);

    const p = new Vector3();
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        sheet(c / (COLS - 1), r / (ROWS - 1), p).toArray(rest, i * 3);
        free[i] = r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1 ? 0 : 1;
      }
    now.set(rest);
    old.set(rest);
    for (let l = 0; l < lengths.length; l++) {
      const [a, b] = [links[l * 2] * 3, links[l * 2 + 1] * 3];
      // A little slack, so the net hangs.
      lengths[l] = Math.hypot(rest[a] - rest[b], rest[a + 1] - rest[b + 1], rest[a + 2] - rest[b + 2]) * 1.03;
    }

    const side: number[] = [];
    const q = new Vector3();
    for (const u of [0, 1]) {
      for (let r = 1; r < ROWS - 1; r += 1) {
        sheet(u, r / (ROWS - 1), p);
        if (p.y < d * 0.36) side.push(p.x, p.y, p.z, p.x, p.y, 0);
        else side.push(p.x, p.y, p.z, p.x, 0, p.z);
      }
    }
    void q;
    sides.geometry.dispose();
    sides.geometry = new BufferGeometry();
    sides.geometry.setAttribute("position", new BufferAttribute(new Float32Array(side), 3));
    asleep = 0;
  };

  let asleep = 0;
  const wake = () => (asleep = 0);

  /** Moves the net. `ball` is relative to the middle of the goal line. */
  const update = (dt: number, ball: Vector3, r: number) => {
    const inside = ball.y > -r && ball.y < d * 1.7 && Math.abs(ball.x) < w * 0.6;
    if (asleep > 1.2 && !inside) return false;
    asleep = inside ? 0 : asleep + dt;
    const g = -h * 2.2 * dt * dt;
    for (let i = 0; i < n; i++) {
      if (!free[i]) continue;
      const k = i * 3;
      for (let a = 0; a < 3; a++) {
        const v = (now[k + a] - old[k + a]) * 0.965;
        old[k + a] = now[k + a];
        now[k + a] += v + (a === 2 ? g : 0) + (rest[k + a] - now[k + a]) * 0.004;
      }
    }
    for (let pass = 0; pass < 5; pass++) {
      for (let l = 0; l < lengths.length; l++) {
        const [i, j] = [links[l * 2], links[l * 2 + 1]];
        const [a, b] = [i * 3, j * 3];
        const dx = now[b] - now[a];
        const dy = now[b + 1] - now[a + 1];
        const dz = now[b + 2] - now[a + 2];
        const len = Math.hypot(dx, dy, dz) || 1;
        if (len < lengths[l]) continue;
        const f = (len - lengths[l]) / len / (free[i] + free[j] || 1);
        if (free[i]) {
          now[a] += dx * f;
          now[a + 1] += dy * f;
          now[a + 2] += dz * f;
        }
        if (free[j]) {
          now[b] -= dx * f;
          now[b + 1] -= dy * f;
          now[b + 2] -= dz * f;
        }
      }
      if (inside)
        for (let i = 0; i < n; i++) {
          if (!free[i]) continue;
          const k = i * 3;
          const dx = now[k] - ball.x;
          const dy = now[k + 1] - ball.y;
          const dz = now[k + 2] - ball.z;
          const len = Math.hypot(dx, dy, dz) || 1;
          const reach = r * 1.06;
          // Only ever pushed outwards: the ball can't slip behind the net.
          if (len < reach) {
            now[k] += (dx / len) * (reach - len);
            now[k + 1] += Math.max(dy / len, 0.25) * (reach - len);
            now[k + 2] += (dz / len) * (reach - len);
          }
        }
    }
    position.needsUpdate = true;
    return true;
  };

  const flatten = new Matrix4();
  /** Long shadows of the frame, away from the sun (lx, ly per unit of height). */
  const setSun = (lx: number, ly: number) => {
    // prettier-ignore
    flatten.set(1, 0, lx, 0, 0, 1, ly, 0, 0, 0, 0, 0.6, 0, 0, 0, 1);
    shade.children.forEach((m) => m.matrix.multiplyMatrices(flatten, m.userData.base));
  };

  return {
    group,
    setSize,
    setSun,
    update,
    wake,
    get size() {
      return { w, h, d, bar };
    },
  };
};

export interface Shot {
  p: Vector3;
  v: Vector3;
  bend: number;
  age: number;
  scored: boolean;
  over: boolean;
}

/** Works out the kick that reaches `target` in `time` seconds. */
export const kickTo = (from: Vector3, target: Vector3, gravity: number, time: number, bend: number): Shot => ({
  p: from.clone(),
  v: new Vector3(
    (target.x - from.x - 0.5 * bend * time * time) / time,
    (target.y - from.y) / time,
    (target.z - from.z + 0.5 * gravity * time * time) / time,
  ),
  bend,
  age: 0,
  scored: false,
  over: false,
});
