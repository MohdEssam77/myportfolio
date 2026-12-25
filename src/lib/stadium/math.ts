// The little bit of linear algebra the stadium needs. Matrices are
// column-major Float32Arrays, the way WebGL wants them.

export type Vec3 = [number, number, number];
export type Mat4 = Float32Array;

export const clamp = (v: number, lo = 0, hi = 1) =>
  Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
export const smoothstep = (lo: number, hi: number, v: number) => {
  const t = clamp((v - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};

export const sub = (a: Vec3, b: Vec3): Vec3 => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const normalize = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export const multiply = (a: Mat4, b: Mat4): Mat4 => {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      out[c * 4 + r] =
        a[r] * b[c * 4] +
        a[4 + r] * b[c * 4 + 1] +
        a[8 + r] * b[c * 4 + 2] +
        a[12 + r] * b[c * 4 + 3];
  return out;
};

// `shiftY` slides the picture up (in NDC) without tilting the camera, like
// the shift lens an architecture photographer would use.
export const perspective = (
  fovY: number,
  aspect: number,
  near: number,
  far: number,
  shiftY = 0,
): Mat4 => {
  const f = 1 / Math.tan((fovY * Math.PI) / 360);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[9] = -shiftY;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
};

export interface Basis {
  right: Vec3;
  up: Vec3;
  back: Vec3;
}

export const basisFor = (eye: Vec3, target: Vec3): Basis => {
  const back = normalize(sub(eye, target));
  const right = normalize(cross([0, 1, 0], back));
  return { back, right, up: cross(back, right) };
};

export const viewMatrix = (eye: Vec3, { right, up, back }: Basis): Mat4 => {
  const dot = (a: Vec3) => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
  // prettier-ignore
  return new Float32Array([
    right[0], up[0], back[0], 0,
    right[1], up[1], back[1], 0,
    right[2], up[2], back[2], 0,
    -dot(right), -dot(up), -dot(back), 1,
  ]);
};

/** Could a sphere be in the picture? Tests the sides of the view, not near/far. */
export const inView = (m: Float32Array, [x, y, z]: Vec3, radius: number) => {
  const row = (i: number) => [m[i], m[4 + i], m[8 + i], m[12 + i]];
  const w = row(3);
  for (const axis of [0, 1]) {
    const side = row(axis);
    for (const sign of [1, -1]) {
      const [a, b, c, d] = w.map((v, i) => v + sign * side[i]);
      if (a * x + b * y + c * z + d < -radius * Math.hypot(a, b, c))
        return false;
    }
  }
  // Behind the camera.
  return w[0] * x + w[1] * y + w[2] * z + w[3] > -radius;
};
