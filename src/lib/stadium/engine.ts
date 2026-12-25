import {
  BOWL_FLOATS,
  PERIMETER,
  RAIL,
  RIBBON,
  ROOF,
  ROWS,
  TIFO_COLS,
  around,
  buildBowl,
  buildFans,
  buildGoals,
} from "./geometry";
import { createMesh, createProgram, createTexture, type GL } from "./gl";
import {
  basisFor,
  inView,
  lerp,
  multiply,
  perspective,
  viewMatrix,
  type Vec3,
} from "./math";
import {
  BOWL_FRAG,
  BOWL_VERT,
  FAN_FRAG,
  FAN_VERT,
  GLOW_FRAG,
  GLOW_VERT,
  GOAL_FRAG,
  GOAL_VERT,
  PITCH_FRAG,
  PITCH_VERT,
  SPRITE_FRAG,
  SPRITE_VERT,
} from "./shaders";

export interface CameraPose {
  eye: Vec3;
  target: Vec3;
  /** Metres visible from left to right at the target, on a 16:10 screen. */
  span: number;
  /** Slides the picture up the screen, in half screen heights. */
  shift: number;
  /** 1 = full picture, lower = further back behind the text. */
  dim: number;
  /** Brightness of the LED boards round the pitch. */
  boards: number;
}

// Everything a frame depends on. The parts of the page that move the
// stadium write here; the engine only reads it.
export interface Scene {
  camera: CameraPose;
  time: number;
  lights: number;
  flare: number;
  cursor: [number, number, number];
  wave: number;
  waveOn: number;
  roar: number;
  flash: number;
  flip: number;
  flipFrom: number;
  /** Six floats each: position, kind, stride, heading. Shadows first. */
  sprites: Float32Array;
  spriteCount: number;
  /** Where the ball pushes a net out: which goal, z, how far. */
  bulge: Vec3;
}

export const MAX_SPRITES = 160;
export const SPRITE_FLOATS = 6;

export const createScene = (camera: CameraPose): Scene => ({
  camera,
  time: 0,
  lights: 1,
  flare: 1,
  cursor: [0, 0, 0],
  wave: 0,
  waveOn: 0,
  roar: 0,
  flash: 1e-5,
  flip: 99,
  flipFrom: TIFO_COLS / 2,
  sprites: new Float32Array(MAX_SPRITES * SPRITE_FLOATS),
  spriteCount: 0,
  bulge: [1, 0, 0],
});

// Projection and view for a pose, shared with the code that lines the tifo
// up with the headline.
export const cameraMatrices = (pose: CameraPose, aspect: number) => {
  const distance = Math.hypot(...pose.eye.map((v, i) => v - pose.target[i]));
  // Narrow screens see less of the stand, but not in proportion: that would
  // leave a phone with a handful of seats.
  const span = pose.span * (aspect / 1.6) ** 0.65;
  const fov = (2 * Math.atan(span / aspect / 2 / distance) * 180) / Math.PI;
  const basis = basisFor(pose.eye, pose.target);
  const projection = perspective(
    Math.min(100, fov),
    aspect,
    0.8,
    420,
    pose.shift,
  );
  return { basis, viewProj: multiply(projection, viewMatrix(pose.eye, basis)) };
};

const build = (gl: GL, canvas: HTMLCanvasElement, spacing: number) => {
  const fanProgram = createProgram(gl, FAN_VERT, FAN_FRAG);
  const bowlProgram = createProgram(gl, BOWL_VERT, BOWL_FRAG);
  const pitchProgram = createProgram(gl, PITCH_VERT, PITCH_FRAG);
  const glowProgram = createProgram(gl, GLOW_VERT, GLOW_FRAG);
  const spriteProgram = createProgram(gl, SPRITE_VERT, SPRITE_FRAG);
  const goalProgram = createProgram(gl, GOAL_VERT, GOAL_FRAG);

  const fans = buildFans(spacing);
  const fanMesh = createMesh(
    gl,
    fans.data,
    [
      { location: 1, size: 3 },
      { location: 2, size: 2 },
      { location: 3, size: 2 },
      { location: 4, size: 1 },
      { location: 5, size: 1 },
    ],
    { instanced: true },
  );
  const bowlMesh = createMesh(gl, buildBowl(), [
    { location: 0, size: 3 },
    { location: 1, size: BOWL_FLOATS - 3 },
  ]);
  const gx = RAIL.x + 0.5;
  const gz = RAIL.z + 0.5;
  const pitchMesh = createMesh(
    gl,
    new Float32Array([-gx, -gz, -gx, gz, gx, -gz, gx, -gz, -gx, gz, gx, gz]),
    [{ location: 0, size: 2 }],
  );

  const spriteMesh = createMesh(
    gl,
    new Float32Array(MAX_SPRITES * SPRITE_FLOATS),
    [
      { location: 1, size: 3 },
      { location: 2, size: 3 },
    ],
    { instanced: true, dynamic: true },
  );
  const goals = buildGoals();
  const goalLayout = [
    { location: 0, size: 3 },
    { location: 1, size: 3 },
  ];
  const frameMesh = createMesh(gl, goals.frame, goalLayout);
  const netMesh = createMesh(gl, goals.net, goalLayout);

  // One glare per bank of floodlights.
  const glows: number[] = [];
  const banks = Math.round(PERIMETER / 9);
  for (let i = 0; i < banks; i++) {
    const p = around(((i + 0.58) / banks) * PERIMETER, ROOF.d);
    glows.push(p.x, ROOF.y - 0.3, p.z, 7.5);
  }
  const glowMesh = createMesh(
    gl,
    new Float32Array(glows),
    [{ location: 1, size: 4 }],
    { instanced: true },
  );

  // Tifo: what the crowd showed before (A) and what it shows now (B).
  const blank = new Uint8Array(TIFO_COLS * ROWS * 4);
  let tifoA = createTexture(gl);
  let tifoB = createTexture(gl);
  const uploadTifo = (texture: WebGLTexture | null, pixels: Uint8Array) => {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      TIFO_COLS,
      ROWS,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      pixels,
    );
  };
  uploadTifo(tifoA, blank);
  uploadTifo(tifoB, blank);

  // LED ticker.
  const ticker = createTexture(gl, { smooth: true, repeat: true });
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R8,
    1,
    1,
    0,
    gl.RED,
    gl.UNSIGNED_BYTE,
    new Uint8Array([0]),
  );
  let tickerLength = 60;

  gl.enable(gl.DEPTH_TEST);

  let aspect = 1;
  let attendance = 1;

  // The blocks in the picture, neighbours in one go. The tifo's seats are
  // always taken; the others as far as the device can keep up.
  const drawCrowd = (viewProj: Float32Array) => {
    let first = 0;
    let count = 0;
    const flush = () => {
      if (!count) return;
      fanProgram.setUint("uFirst", first);
      fanMesh.draw(count, first);
      count = 0;
    };
    for (const block of fans.blocks) {
      if (!inView(viewProj, block.center, block.radius)) continue;
      if (first + count !== block.first) flush();
      if (!count) first = block.first;
      count += Math.round(block.tifo + (block.count - block.tifo) * attendance);
    }
    flush();
  };

  return {
    /** How many of the seats outside the tifo are taken, 0..1. */
    setAttendance: (share: number) => (attendance = share),
    resize: (width: number, height: number, ratio: number) => {
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      gl.viewport(0, 0, canvas.width, canvas.height);
      aspect = canvas.width / canvas.height;
    },
    aspect: () => aspect,
    setTifo: (pixels: Uint8Array) => {
      [tifoA, tifoB] = [tifoB, tifoA];
      uploadTifo(tifoB, pixels);
    },
    setTicker: (text: string) => {
      const c = document.createElement("canvas");
      const ctx = c.getContext("2d")!;
      const height = 64;
      const font = `900 50px "Big Shoulders Display", Impact, sans-serif`;
      ctx.font = font;
      const width = ctx.measureText(text).width;
      c.width = Math.min(4096, Math.ceil(width));
      c.height = height;
      ctx.font = font;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, c.width, height);
      ctx.fillStyle = "#fff";
      ctx.textBaseline = "middle";
      ctx.scale(c.width / width, 1);
      ctx.fillText(text, 0, height / 2 + 3);
      gl.bindTexture(gl.TEXTURE_2D, ticker);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      tickerLength = (width / height) * (RIBBON.y1 - RIBBON.y0);
    },
    draw: (scene: Scene) => {
      const { camera } = scene;
      const { basis, viewProj } = cameraMatrices(camera, aspect);

      const sky = lerp(0.35, 1, scene.lights) * camera.dim;
      gl.clearColor(
        0.012 + 0.012 * sky,
        0.045 + 0.03 * sky,
        0.032 + 0.026 * sky,
        1,
      );
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND);

      for (const program of [
        bowlProgram,
        pitchProgram,
        fanProgram,
        glowProgram,
        spriteProgram,
        goalProgram,
      ]) {
        program.use();
        program.matrix("uViewProj", viewProj);
        program.set("uEye", ...camera.eye);
        program.set("uDim", camera.dim);
        program.set("uLights", scene.lights);
        program.set("uTime", scene.time);
      }

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, ticker);
      bowlProgram.use();
      bowlProgram.setInt("uTicker", 0);
      bowlProgram.set("uTickerSize", tickerLength, 1);
      bowlProgram.set("uPerimeter", PERIMETER);
      bowlProgram.set("uBanks", banks);
      bowlProgram.set("uBoards", camera.boards);
      bowlMesh.draw();

      pitchProgram.use();
      pitchMesh.draw();

      gl.bindTexture(gl.TEXTURE_2D, tifoA);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, tifoB);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      fanProgram.use();
      fanProgram.setInt("uTifoA", 0);
      fanProgram.setInt("uTifoB", 1);
      fanProgram.set("uAspect", aspect, 1);
      fanProgram.set("uCursor", ...scene.cursor);
      fanProgram.set("uWave", scene.wave);
      fanProgram.set("uWaveOn", scene.waveOn);
      fanProgram.set("uRoar", scene.roar);
      fanProgram.set("uFlash", scene.flash);
      fanProgram.setUint("uTick", Math.floor(scene.time * 9));
      fanProgram.set("uFlip", scene.flip);
      fanProgram.set("uFlipFrom", scene.flipFrom);
      drawCrowd(viewProj);

      spriteProgram.use();
      spriteProgram.set("uRight", ...basis.right);
      spriteMesh.update(scene.sprites);
      spriteMesh.draw(scene.spriteCount);

      goalProgram.use();
      goalProgram.set("uBulge", ...scene.bulge);
      frameMesh.draw();

      gl.depthMask(false);
      netMesh.draw();
      glowProgram.use();
      glowProgram.set("uRight", ...basis.right);
      glowProgram.set("uUp", ...basis.up);
      glowProgram.set("uFlare", scene.flare);
      glowMesh.draw();
      gl.depthMask(true);
    },
  };
};

export const createEngine = (
  canvas: HTMLCanvasElement,
  { spacing }: { spacing: number },
) => {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: true,
    powerPreference: "high-performance",
    failIfMajorPerformanceCaveat: true,
  }) as GL | null;
  if (!gl) return null;

  let live = build(gl, canvas, spacing);
  type Live = typeof live;
  // The last of everything the engine was told, for `rebuild`.
  let size: Parameters<Live["resize"]> | null = null;
  let seats = 1;
  let ticker = "";
  let tifo: Uint8Array | null = null;

  return {
    gl,
    aspect: () => live.aspect(),
    draw: (scene: Scene) => live.draw(scene),
    resize: (...next: Parameters<Live["resize"]>) =>
      live.resize(...(size = next)),
    setAttendance: (share: number) => live.setAttendance((seats = share)),
    setTicker: (text: string) => live.setTicker((ticker = text)),
    setTifo: (pixels: Uint8Array) => live.setTifo((tifo = pixels)),
    /** Phones take the context from tabs in the background; start again. */
    rebuild: () => {
      live = build(gl, canvas, spacing);
      if (size) live.resize(...size);
      live.setAttendance(seats);
      if (ticker) live.setTicker(ticker);
      if (tifo) live.setTifo(tifo);
    },
  };
};

export type Engine = NonNullable<ReturnType<typeof createEngine>>;
