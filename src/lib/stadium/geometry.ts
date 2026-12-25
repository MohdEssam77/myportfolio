// The ground plan, in metres. The pitch lies on y = 0 with its long side
// along x; the main stand is the one at negative z, facing the camera.

export const PITCH = { x: 52.5, z: 34 };

// Inner rail of the stands: a rounded rectangle that every row runs
// parallel to, `d` metres further out.
export const RAIL = { x: 61, z: 42, r: 13 };

export const LOWER_ROWS = 24;
export const UPPER_ROWS = 30;
export const ROWS = LOWER_ROWS + UPPER_ROWS;
const TREAD = 0.8;
const LOWER = { d: 0.6, y: 1.5, rise: 0.44 };
const LOWER_END = {
  d: LOWER.d + LOWER_ROWS * TREAD,
  y: LOWER.y + LOWER_ROWS * LOWER.rise,
};
export const RIBBON = {
  d: LOWER_END.d,
  y0: LOWER_END.y + 0.1,
  y1: LOWER_END.y + 2.7,
};
const UPPER = { d: LOWER_END.d + 0.3, y: RIBBON.y1 + 0.1, rise: 0.62 };
const UPPER_END = {
  d: UPPER.d + UPPER_ROWS * TREAD,
  y: UPPER.y + UPPER_ROWS * UPPER.rise,
};
export const ROOF = {
  d: 15,
  y: UPPER_END.y + 9.5,
  back: UPPER_END.d + 1.5,
  backY: UPPER_END.y + 5.5,
};

// Row 0 is the very top of the upper tier, like the rows of a picture.
export const rowSpot = (row: number) => {
  if (row < UPPER_ROWS) {
    const r = UPPER_ROWS - 1 - row;
    return { d: UPPER.d + r * TREAD, y: UPPER.y + r * UPPER.rise };
  }
  const r = ROWS - 1 - row;
  return { d: LOWER.d + r * TREAD, y: LOWER.y + r * LOWER.rise };
};

export const SEAT = 0.5;
const STRAIGHT_X = 2 * (RAIL.x - RAIL.r);
const STRAIGHT_Z = 2 * (RAIL.z - RAIL.r);
// Corners fan out with every row; distances round them are measured here.
const CORNER_REF = RAIL.r + 20;
const CORNER_LEN = (CORNER_REF * Math.PI) / 2;
export const PERIMETER = 2 * STRAIGHT_X + 2 * STRAIGHT_Z + 4 * CORNER_LEN;

// A point `d` metres outside the rail, `s` metres round the bowl. s = 0 is
// the middle of the main stand and it grows to the right as seen from the
// pitch. `nx`/`nz` point back at the pitch.
type Side = {
  len: number;
  at: (
    t: number,
    d: number,
  ) => { x: number; z: number; nx: number; nz: number };
};

const CX = RAIL.x - RAIL.r;
const CZ = RAIL.z - RAIL.r;
const corner = (x: number, z: number, from: number): Side => ({
  len: CORNER_LEN,
  at: (t, d) => {
    const a = from + (t / CORNER_LEN) * (Math.PI / 2);
    const ox = Math.sin(a);
    const oz = -Math.cos(a);
    return {
      x: x + ox * (RAIL.r + d),
      z: z + oz * (RAIL.r + d),
      nx: -ox,
      nz: -oz,
    };
  },
});
const SIDES: Side[] = [
  {
    len: STRAIGHT_X,
    at: (t, d) => ({ x: -CX + t, z: -(RAIL.z + d), nx: 0, nz: 1 }),
  },
  corner(CX, -CZ, 0),
  {
    len: STRAIGHT_Z,
    at: (t, d) => ({ x: RAIL.x + d, z: -CZ + t, nx: -1, nz: 0 }),
  },
  corner(CX, CZ, Math.PI / 2),
  {
    len: STRAIGHT_X,
    at: (t, d) => ({ x: CX - t, z: RAIL.z + d, nx: 0, nz: -1 }),
  },
  corner(-CX, CZ, Math.PI),
  {
    len: STRAIGHT_Z,
    at: (t, d) => ({ x: -(RAIL.x + d), z: CZ - t, nx: 1, nz: 0 }),
  },
  corner(-CX, -CZ, (3 * Math.PI) / 2),
];

export const around = (s: number, d: number) => {
  let left = (((s + STRAIGHT_X / 2) % PERIMETER) + PERIMETER) % PERIMETER;
  for (const side of SIDES) {
    if (left <= side.len) return side.at(left, d);
    left -= side.len;
  }
  return SIDES[0].at(0, d);
};

// Columns the tifo picture covers: the main stand and both its corners.
export const TIFO_COLS = 512;

/** A slice of the bowl whose seats lie together in the buffer. */
export interface Block {
  first: number;
  count: number;
  /** Seats that hold the tifo. They come first and are always drawn. */
  tifo: number;
  center: [number, number, number];
  radius: number;
}

const BLOCKS = 28;

// One entry per seat: position, facing (its length is the seat's width), tifo
// column/row, a random seed and how far round the bowl it is (0..1). Sorted
// into blocks, so that whatever is out of the picture can be skipped, and
// shuffled inside them, so that a slow device can leave some seats empty.
export const buildFans = (spacing: number) => {
  const main: number[][][] = Array.from({ length: BLOCKS }, () => []);
  const rest: number[][][] = Array.from({ length: BLOCKS }, () => []);
  // Mulberry32: the same crowd turns up for every visit.
  let state = 17;
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const half = PERIMETER / 2;
  const mainEdge = STRAIGHT_X / 2 + CORNER_LEN * 0.75;
  for (let row = 0; row < ROWS; row++) {
    const { d, y } = rowSpot(row);
    for (let s = -half; s < half; ) {
      const isMain = Math.abs(s) <= mainEdge;
      const p = around(s, d);
      const col = Math.round(s / SEAT) + TIFO_COLS / 2;
      // Stairs through every block that isn't part of the picture.
      const width = isMain ? SEAT : spacing;
      const aisle = !isMain && Math.abs(((s % 13) + 13) % 13) < 1.1;
      if (!aisle) {
        const jitter = isMain ? 0 : (random() - 0.5) * 0.2;
        const along = s / PERIMETER + 0.5;
        const block = Math.min(BLOCKS - 1, Math.floor(along * BLOCKS));
        (isMain ? main : rest)[block].push([
          p.x + (p.nz !== 0 ? jitter : 0),
          y,
          p.z + (p.nx !== 0 ? jitter : 0),
          p.nx * width,
          p.nz * width,
          col,
          row,
          random(),
          along,
        ]);
      }
      // In the corners the outer rows are longer, so they seat more.
      const onCorner = p.nx !== 0 && p.nz !== 0;
      const stretch = onCorner ? CORNER_REF / (RAIL.r + d) : 1;
      s += width * stretch;
    }
  }

  let first = 0;
  const blocks = main.map((tifo, i): Block => {
    const others = rest[i];
    for (let k = others.length - 1; k > 0; k--) {
      const other = Math.floor(random() * (k + 1));
      [others[k], others[other]] = [others[other], others[k]];
    }
    const seats = (main[i] = [...tifo, ...others]);
    const box = [0, 1, 2].map((axis) => {
      const values = seats.map((seat) => seat[axis]);
      return [Math.min(...values), Math.max(...values)];
    });
    const block: Block = {
      first,
      count: seats.length,
      tifo: tifo.length,
      center: [0, 1, 2].map(
        (a) => (box[a][0] + box[a][1]) / 2,
      ) as Block["center"],
      // Room for raised arms, cards and camera flashes.
      radius: Math.hypot(...box.map(([from, to]) => (to - from) / 2)) + 3,
    };
    first += seats.length;
    return block;
  });
  return { data: new Float32Array(main.flat(2)), blocks };
};

// What a stretch of the bowl is made of; the shader paints each differently.
export const enum Surface {
  Concrete = 0,
  Ribbon = 1,
  Boards = 2,
  Roof = 3,
  Lamps = 4,
}

export const BOWL_FLOATS = 6;

// The bowl under the crowd: a cross-section swept round the pitch. Each
// vertex: position, along (m), across (0..1), surface.
export const buildBowl = () => {
  const lowerEnd = rowSpot(UPPER_ROWS);
  const upperStart = rowSpot(UPPER_ROWS - 1);
  const upperEnd = rowSpot(0);
  const strips: [number, number, number, number, Surface][] = [
    [-3.2, 0, -3.2, 1.05, Surface.Boards],
    [0, 0, 0, 1.4, Surface.Concrete],
    [0, 1.4, lowerEnd.d + 0.4, lowerEnd.y, Surface.Concrete],
    [RIBBON.d, RIBBON.y0 - 0.3, RIBBON.d, RIBBON.y0, Surface.Concrete],
    [RIBBON.d, RIBBON.y0, RIBBON.d, RIBBON.y1, Surface.Ribbon],
    [
      upperStart.d,
      upperStart.y - 0.1,
      upperEnd.d + 0.6,
      upperEnd.y,
      Surface.Concrete,
    ],
    [upperEnd.d + 0.8, upperEnd.y - 1, ROOF.back, ROOF.backY, Surface.Concrete],
    [ROOF.back, ROOF.backY, ROOF.d, ROOF.y, Surface.Roof],
    [ROOF.d, ROOF.y - 0.9, ROOF.d, ROOF.y + 0.4, Surface.Lamps],
    // From outside (the final aerial shot) the bowl needs a facade.
    [ROOF.back + 0.2, 0, ROOF.back + 0.2, ROOF.backY, Surface.Concrete],
  ];
  const STEPS = 132;
  const out: number[] = [];
  for (const [d0, y0, d1, y1, surface] of strips) {
    for (let i = 0; i < STEPS; i++) {
      const s0 = (i / STEPS) * PERIMETER;
      const s1 = ((i + 1) / STEPS) * PERIMETER;
      const a = around(s0, d0);
      const b = around(s1, d0);
      const c = around(s0, d1);
      const e = around(s1, d1);
      // prettier-ignore
      out.push(
        a.x, y0, a.z, s0, 0, surface,
        b.x, y0, b.z, s1, 0, surface,
        c.x, y1, c.z, s0, 1, surface,
        c.x, y1, c.z, s0, 1, surface,
        b.x, y0, b.z, s1, 0, surface,
        e.x, y1, e.z, s1, 1, surface,
      );
    }
  }
  return new Float32Array(out);
};

export const GOAL = { half: 3.66, height: 2.44, line: PITCH.x };

// Both goals: a frame of thin crossed boards, and a net of four panels.
// Each vertex: position, then net coordinates and 1 (0 for the frame).
export const buildGoals = () => {
  const frame: number[] = [];
  const net: number[] = [];
  type P = [number, number, number];
  const quad = (
    into: number[],
    a: P,
    b: P,
    c: P,
    d: P,
    isNet: boolean,
    u = 1,
    v = 1,
  ) => {
    // Nets are split up so that they can bulge.
    const n = isNet ? 10 : 1;
    const at = (s: number, t: number) => {
      const p = [0, 1, 2].map(
        (i) =>
          (a[i] * (1 - s) + b[i] * s) * (1 - t) +
          (d[i] * (1 - s) + c[i] * s) * t,
      );
      return [...p, s * u, t * v, isNet ? 1 : 0];
    };
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const [s0, s1, t0, t1] = [i / n, (i + 1) / n, j / n, (j + 1) / n];
        for (const [s, t] of [
          [s0, t0],
          [s1, t0],
          [s0, t1],
          [s0, t1],
          [s1, t0],
          [s1, t1],
        ])
          into.push(...at(s, t));
      }
  };
  const W = 0.06;
  const { half, height } = GOAL;
  for (const side of [-1, 1]) {
    const x = side * GOAL.line;
    const top = side * (GOAL.line + 0.9);
    const back = side * (GOAL.line + 2);
    for (const z of [-half, half]) {
      quad(
        frame,
        [x, 0, z - W],
        [x, 0, z + W],
        [x, height + W, z + W],
        [x, height + W, z - W],
        false,
      );
      quad(
        frame,
        [x - W, 0, z],
        [x + W, 0, z],
        [x + W, height + W, z],
        [x - W, height + W, z],
        false,
      );
      quad(
        net,
        [x, 0, z],
        [back, 0, z],
        [top, height, z],
        [x, height, z],
        true,
        2,
        height,
      );
    }
    quad(
      frame,
      [x, height - W, -half],
      [x, height - W, half],
      [x, height + W, half],
      [x, height + W, -half],
      false,
    );
    quad(
      frame,
      [x - W, height, -half],
      [x - W, height, half],
      [x + W, height, half],
      [x + W, height, -half],
      false,
    );
    quad(
      net,
      [back, 0, -half],
      [back, 0, half],
      [top, height, half],
      [top, height, -half],
      true,
      half * 2,
      2.7,
    );
    quad(
      net,
      [x, height, -half],
      [x, height, half],
      [top, height, half],
      [top, height, -half],
      true,
      half * 2,
      0.9,
    );
  }
  return { frame: new Float32Array(frame), net: new Float32Array(net) };
};
