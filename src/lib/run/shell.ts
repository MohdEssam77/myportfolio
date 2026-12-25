// The ball itself: 32 loose panels around a golden core. Panels ride on the
// ball, fly off to become project pictures, and come back later.
import {
  BufferGeometry,
  DataTexture,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  Vector3,
  type Material,
  type WebGLRenderer,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { materials } from "./looks";
import { HEX_RADIUS, panelGeometry, seats, type Seat } from "./panels";

export interface Slot {
  el: HTMLElement;
  /** Centre and width on the page. */
  x: number;
  y: number;
  w: number;
  /** Scroll position at which its panel leaves the ball. */
  open: number;
  /** Seconds after that. */
  delay: number;
  picture: Mesh["material"] | null;
}

interface Piece {
  seat: Seat;
  mesh: Mesh<BufferGeometry, Material[]>;
  leather: Material;
  slot: Slot | null;
  /** 0 on the ball, 1 landed or gone. */
  out: number;
  /** 0 gone, 1 back on the ball. */
  back: number;
  wait: number;
  far: Vector3;
}

const FLIGHT = 0.95;
const RETURN = 0.8;
const FACE_DOWN = new Quaternion(0, 1, 0, 0); // turned over, picture side up
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

export const createShell = (look: ReturnType<typeof materials>, renderer: WebGLRenderer) => {
  const group = new Group();
  const shapes = { hex: panelGeometry("hex"), pent: panelGeometry("pent") };
  const all = seats();

  const pieces: Piece[] = all.map((seat, i) => {
    // The first twelve seats are the dark ones; a third of them carry the number.
    const leather = seat.kind === "hex" ? look.white : i % 3 ? look.ink : look.number;
    const mesh = new Mesh(shapes[seat.kind], [leather, look.lining, look.edge]) as Piece["mesh"];
    mesh.morphTargetInfluences = [0];
    mesh.frustumCulled = false;
    group.add(mesh);
    const far = seat.position.clone().multiplyScalar(9 + ((i * 7) % 5));
    far.z = Math.abs(far.z) * 0.9 + 3;
    return { seat, mesh, leather, slot: null, out: 0, back: 0, wait: 0, far };
  });

  // What is inside: the same ball again, in gold.
  const core = new Group();
  const golden = mergeGeometries(
    all.map((seat) => {
      const g = shapes[seat.kind].clone();
      g.morphAttributes = {};
      const leatherOnly = g.groups[0];
      g.setIndex([...(g.index!.array as Uint16Array)].slice(leatherOnly.start, leatherOnly.start + leatherOnly.count));
      g.clearGroups();
      g.applyMatrix4(new Matrix4().compose(seat.position, seat.quaternion, new Vector3(1, 1, 1)));
      return g;
    }),
  );
  core.add(new Mesh(golden, look.gold), new Mesh(new SphereGeometry(0.945, 48, 32), look.seam));
  group.add(core);

  let slots: Slot[] = [];
  let closeAt = Infinity;
  let burstAt = Infinity;

  const loadPicture = async (slot: Slot) => {
    if (slot.picture) return;
    slot.picture = look.lining;
    const media = slot.el.querySelector<HTMLImageElement | HTMLVideoElement>("img, video");
    if (!media) return;
    let img: HTMLImageElement;
    if (media instanceof HTMLVideoElement) {
      img = new Image();
      img.src = media.poster;
    } else {
      img = media;
      img.loading = "eager";
    }
    try {
      await img.decode();
    } catch {
      return;
    }
    const texture = new Texture(img);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    // Same crop as "object-fit: cover; object-position: top".
    const box = 2 / Math.sqrt(3);
    const ratio = img.naturalWidth / img.naturalHeight;
    if (ratio > box) {
      texture.repeat.set(box / ratio, 1);
      texture.offset.set((1 - box / ratio) / 2, 0);
    } else {
      texture.repeat.set(1, ratio / box);
      texture.offset.set(0, 1 - ratio / box);
    }
    texture.needsUpdate = true;
    renderer.initTexture(texture);
    slot.picture = new MeshBasicMaterial({ map: texture, toneMapped: false });
    pieces.forEach((p) => p.slot === slot && dress(p));
  };

  const dress = (p: Piece) => {
    p.mesh.material = [p.leather, (p.slot?.picture as Material) ?? look.lining, look.edge];
  };

  const setLayout = (next: Slot[], burst: number, close: number) => {
    next.forEach((slot, i) => (slot.picture = slots[i]?.el === slot.el ? slots[i].picture : null));
    pieces.forEach((p) => {
      if (p.slot) p.slot = next.find((s) => s.el === p.slot!.el) ?? null;
    });
    slots = next;
    burstAt = burst;
    closeAt = close;
  };

  /** Loads the pictures one at a time, so scrolling stays smooth. */
  const preload = async () => {
    for (const slot of [...slots]) {
      await loadPicture(slot);
      await new Promise((done) => setTimeout(done, 60));
    }
  };

  /** One panel with a picture, for warming up the graphics card. */
  const sample = () => {
    const picture = new MeshBasicMaterial({ map: new DataTexture(new Uint8Array(4), 1, 1), toneMapped: false });
    picture.map!.colorSpace = SRGBColorSpace;
    const mesh = new Mesh(shapes.hex, [look.white, picture, look.edge]);
    mesh.morphTargetInfluences = [0];
    return mesh;
  };

  const home = { p: new Vector3(), q: new Quaternion() };
  const goal = { p: new Vector3(), q: new Quaternion() };
  const mid = new Vector3();
  const score = new Vector3();

  const place = (p: Piece, centre: Vector3, spin: Quaternion, r: number) => {
    home.p.copy(p.seat.position).applyQuaternion(spin).multiplyScalar(r).add(centre);
    home.q.copy(spin).multiply(p.seat.quaternion);
  };

  /**
   * @param s where the ball is on its route (a scroll position)
   * @param toFloor turns a page position into scene coordinates
   * @returns true while panels are in the air
   */
  const update = (
    s: number,
    dt: number,
    centre: Vector3,
    spin: Quaternion,
    r: number,
    toFloor: (x: number, y: number, z: number, out: Vector3) => Vector3,
    visible: (y: number) => boolean,
  ) => {
    let busy = false;
    const closing = s >= closeAt;

    for (const slot of slots) {
      const taken = pieces.find((p) => p.slot === slot);
      if (s >= slot.open && !taken) {
        toFloor(slot.x, slot.y, 0, goal.p).sub(centre).normalize();
        let best: Piece | null = null;
        let bestScore = -Infinity;
        for (const p of pieces) {
          if (p.slot || p.seat.kind !== "hex" || p.out > 0) continue;
          score.copy(p.seat.position).applyQuaternion(spin);
          const value = score.z * 0.9 + score.dot(goal.p);
          if (value > bestScore) [best, bestScore] = [p, value];
        }
        if (best) {
          best.slot = slot;
          best.wait = visible(slot.y) ? slot.delay : 0;
          dress(best);
          void loadPicture(slot);
        } else slot.el.classList.add("landed");
      }
    }

    let gone = 0;
    pieces.forEach((p, i) => {
      const leave = p.slot ? s >= p.slot.open : s >= burstAt;
      const quick = p.slot && !visible(p.slot.y) ? 6 : 1;
      if (leave && p.wait > 0) p.wait -= dt;
      const before = p.out;
      if (leave && p.wait <= 0) p.out = Math.min(1, p.out + (dt / FLIGHT) * quick);
      else if (!leave) p.out = Math.max(0, p.out - (dt / FLIGHT) * 1.3 * quick);
      if (!leave && !p.slot && p.out === 0) p.wait = 0.02 * (i % 12);
      const wasBack = p.back;
      p.back = clamp01(p.back + ((closing ? 1 : -1) * dt) / (RETURN + (i % 8) * 0.06));
      if (p.out !== before || p.back !== wasBack || (leave && p.wait > 0)) busy = true;

      p.slot?.el.classList.toggle("landed", p.out === 1);
      if (p.slot && p.out === 0 && !leave) {
        p.slot = null;
        dress(p);
      }

      place(p, centre, spin, r);
      const { mesh } = p;
      mesh.visible = true;
      let bend = 0;

      if (p.back > 0 && p.out === 1) {
        const e = 1 - (1 - p.back) ** 3;
        mid.copy(p.far).multiplyScalar(r).add(centre);
        mesh.position.lerpVectors(mid, home.p, e);
        goal.q.copy(home.q).multiply(FACE_DOWN);
        mesh.quaternion.slerpQuaternions(goal.q, home.q, e);
        mesh.scale.setScalar(r * (1 + (1 - e) * 0.6));
        gone += 1 - e;
      } else if (p.out > 0) {
        const e = smooth(p.out);
        gone += e;
        if (p.slot) {
          const scale = p.slot.w / 2 / HEX_RADIUS;
          toFloor(p.slot.x, p.slot.y, 0.014 * scale, goal.p);
          mid.lerpVectors(home.p, goal.p, 0.42);
          mid.z += r * 2.6 + home.p.distanceTo(goal.p) * 0.35;
          const [a, b, c] = [(1 - e) ** 2, 2 * e * (1 - e), e * e];
          mesh.position
            .copy(home.p)
            .multiplyScalar(a)
            .addScaledVector(mid, b)
            .addScaledVector(goal.p, c);
          mesh.quaternion.slerpQuaternions(home.q, FACE_DOWN, smooth(clamp01(p.out * 1.15)));
          mesh.scale.setScalar(r + (scale - r) * e);
          bend = smooth(clamp01((p.out - 0.1) / 0.75));
          if (p.out === 1) mesh.visible = false;
        } else {
          const e2 = p.out ** 1.8;
          mid.copy(p.far).multiplyScalar(r).add(centre);
          mesh.position.lerpVectors(home.p, mid, e2);
          goal.q.copy(home.q).multiply(FACE_DOWN);
          mesh.quaternion.slerpQuaternions(home.q, goal.q, e2);
          mesh.scale.setScalar(r * (1 + e2 * 0.6));
          if (p.out === 1) mesh.visible = false;
        }
      } else {
        mesh.position.copy(home.p);
        mesh.quaternion.copy(home.q);
        mesh.scale.setScalar(r);
      }
      mesh.morphTargetInfluences![0] = bend;
    });

    const bare = gone / pieces.length;
    core.position.copy(centre);
    core.quaternion.copy(spin);
    core.scale.setScalar(r * (0.925 + 0.075 * smooth(clamp01(bare * 1.6 - 0.6))));
    return busy;
  };

  return { group, pieces, sample, setLayout, preload, update };
};
