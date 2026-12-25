// Thin helpers over WebGL2, so the engine reads like a list of draw calls.

export type GL = WebGL2RenderingContext;

export interface Program {
  use: () => void;
  set: (name: string, ...v: number[]) => void;
  setInt: (name: string, v: number) => void;
  setUint: (name: string, v: number) => void;
  matrix: (name: string, m: Float32Array) => void;
}

export const createProgram = (
  gl: GL,
  vertex: string,
  fragment: string,
): Program => {
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    const logs = gl
      .getAttachedShaders(program)
      ?.map((s) => gl.getShaderInfoLog(s));
    throw new Error(
      `stadium shader: ${gl.getProgramInfoLog(program)} ${logs?.join(" ")}`,
    );
  }

  const cache = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
    return cache.get(name) ?? null;
  };
  return {
    use: () => gl.useProgram(program),
    set: (name, ...v) => {
      if (v.length === 1) gl.uniform1f(at(name), v[0]);
      else if (v.length === 2) gl.uniform2f(at(name), v[0], v[1]);
      else gl.uniform3f(at(name), v[0], v[1], v[2]);
    },
    setInt: (name, v) => gl.uniform1i(at(name), v),
    setUint: (name, v) => gl.uniform1ui(at(name), v),
    matrix: (name, m) => gl.uniformMatrix4fv(at(name), false, m),
  };
};

// A quad as a strip: x from -0.5 to 0.5, y from 0 (the feet) to 1.
const QUAD = new Float32Array([-0.5, 0, 0.5, 0, -0.5, 1, 0.5, 1]);

interface Layout {
  location: number;
  size: number;
}

// A vertex array for `data`. With `instanced`, every record is drawn as a
// quad (location 0) instead of being a vertex itself.
export const createMesh = (
  gl: GL,
  data: Float32Array,
  layout: Layout[],
  { instanced = false, dynamic = false } = {},
) => {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  if (instanced) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    data,
    dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW,
  );
  const stride = layout.reduce((sum, l) => sum + l.size, 0);
  // Where the records are read from; WebGL2 can't start an instanced draw
  // anywhere but at the beginning.
  let start = 0;
  const readFrom = (first: number) => {
    start = first;
    let offset = first * stride;
    for (const { location, size } of layout) {
      gl.vertexAttribPointer(
        location,
        size,
        gl.FLOAT,
        false,
        stride * 4,
        offset * 4,
      );
      offset += size;
    }
  };
  readFrom(0);
  for (const { location } of layout) {
    gl.enableVertexAttribArray(location);
    if (instanced) gl.vertexAttribDivisor(location, 1);
  }
  gl.bindVertexArray(null);
  const records = data.length / stride;
  return {
    draw: (count = records, first = 0) => {
      gl.bindVertexArray(vao);
      if (instanced && first !== start) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        readFrom(first);
      }
      if (instanced) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      else gl.drawArrays(gl.TRIANGLES, 0, count);
    },
    update: (next: Float32Array) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, next);
    },
  };
};

export const createTexture = (
  gl: GL,
  { smooth = false, repeat = false } = {},
) => {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST,
  );
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MAG_FILTER,
    smooth ? gl.LINEAR : gl.NEAREST,
  );
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_WRAP_S,
    repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
};
