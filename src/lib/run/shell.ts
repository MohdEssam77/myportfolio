// The ball itself: 32 loose panels around a golden core. They burst off after
// the last project and come back later.
import {
  BufferGeometry,
  Group,
  Matrix4,
  Mesh,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Material,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { materials } from "./looks";
import { panelGeometry, seats, type Seat } from "./panels";

interface Piece {
  seat: Seat;
  mesh: Mesh<BufferGeometry, Material[]>;
  /** 0 on the ball, 1 gone. */
  out: number;
  /** 0 gone, 1 back on the ball. */
  back: number;
  wait: number;
  far: Vector3;
}

const FLIGHT = 0.95;
const RETURN = 0.8;
const FACE_DOWN = new Quaternion(0, 1, 0, 0); // turned over
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

export const createShell = (look: ReturnType<typeof materials>) => {
  const group = new Group();
  const shapes = { hex: panelGeometry("hex"), pent: panelGeometry("pent") };
  const all = seats();

  const pieces: Piece[] = all.map((seat, i) => {
    // The first twelve seats are the dark ones; a third of them carry the number.
    const leather = seat.kind === "hex" ? look.white : i % 3 ? look.ink : look.number;
    const mesh = new Mesh(shapes[seat.kind], [leather, look.lining, look.edge]) as Piece["mesh"];
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    group.add(mesh);
    const far = seat.position.clone().multiplyScalar(9 + ((i * 7) % 5));
    far.z = Math.abs(far.z) * 0.9 + 3;
    return { seat, mesh, out: 0, back: 0, wait: 0, far };
  });

  // What is inside: the same ball again, in gold.
  const core = new Group();
  const golden = mergeGeometries(
    all.map((seat) => {
      const g = shapes[seat.kind].clone();
      const leatherOnly = g.groups[0];
      g.setIndex([...(g.index!.array as Uint16Array)].slice(leatherOnly.start, leatherOnly.start + leatherOnly.count));
      g.clearGroups();
      g.applyMatrix4(new Matrix4().compose(seat.position, seat.quaternion, new Vector3(1, 1, 1)));
      return g;
    }),
  );
  core.add(new Mesh(golden, look.gold), new Mesh(new SphereGeometry(0.945, 48, 32), look.seam));
  core.children.forEach((o) => (o.castShadow = true));
  group.add(core);

  let closeAt = Infinity;
  let burstAt = Infinity;
  const setLayout = (burst: number, close: number) => {
    burstAt = burst;
    closeAt = close;
  };

  const home = { p: new Vector3(), q: new Quaternion() };
  const turned = new Quaternion();
  const mid = new Vector3();

  const place = (p: Piece, centre: Vector3, spin: Quaternion, r: number) => {
    home.p.copy(p.seat.position).applyQuaternion(spin).multiplyScalar(r).add(centre);
    home.q.copy(spin).multiply(p.seat.quaternion);
  };

  /**
   * @param s where the ball is on its route (a scroll position)
   * @returns true while panels are in the air
   */
  const update = (s: number, dt: number, centre: Vector3, spin: Quaternion, r: number) => {
    let busy = false;
    const closing = s >= closeAt;
    const leave = s >= burstAt;
    let gone = 0;
    pieces.forEach((p, i) => {
      if (leave && p.wait > 0) p.wait -= dt;
      const before = p.out;
      if (leave && p.wait <= 0) p.out = Math.min(1, p.out + dt / FLIGHT);
      else if (!leave) p.out = Math.max(0, p.out - (dt / FLIGHT) * 1.3);
      if (!leave && p.out === 0) p.wait = 0.012 * (i % 12);
      const wasBack = p.back;
      p.back = clamp01(p.back + ((closing ? 1 : -1) * dt) / (RETURN + (i % 8) * 0.06));
      if (p.out !== before || p.back !== wasBack || (leave && p.wait > 0)) busy = true;

      place(p, centre, spin, r);
      const { mesh } = p;
      mesh.visible = true;
      // How far away it is, going or coming.
      const away = p.back > 0 && p.out === 1 ? (1 - p.back) ** 3 : p.out ** 1.8;
      gone += p.back > 0 && p.out === 1 ? away : smooth(p.out);
      if (away === 0) {
        mesh.position.copy(home.p);
        mesh.quaternion.copy(home.q);
        mesh.scale.setScalar(r);
        return;
      }
      mid.copy(p.far).multiplyScalar(r).add(centre);
      mesh.position.lerpVectors(home.p, mid, away);
      turned.copy(home.q).multiply(FACE_DOWN);
      mesh.quaternion.slerpQuaternions(home.q, turned, away);
      mesh.scale.setScalar(r * (1 + away * 0.6));
      mesh.visible = away < 1;
    });

    const bare = gone / pieces.length;
    core.position.copy(centre);
    core.quaternion.copy(spin);
    core.scale.setScalar(r * (0.925 + 0.075 * smooth(clamp01(bare * 1.6 - 0.6))));
    return busy;
  };

  return { group, setLayout, update };
};
