import { prefersReducedMotion } from "@lib/motion";
import {
  createEngine,
  createScene,
  type CameraPose,
  type Engine,
  type Scene,
} from "./engine";

// Runs the show: owns the engine and the scene, and calls every module once
// per frame. Under reduced motion there is no loop at all; a still picture
// is redrawn only when something actually changes.

export interface Stage {
  engine: Engine;
  scene: Scene;
  still: boolean;
  /** Called before every frame with the seconds since the last one. */
  onFrame: (hook: (dt: number) => void) => void;
  onResize: (hook: () => void) => void;
  /** Draw a new still picture (needed under reduced motion or paused). */
  redraw: () => void;
  paused: boolean;
}

// Best first; a device that can't keep up moves down. `seats` is how full
// the ground is outside the tifo, `every` skips frames of the stadium so
// that the page itself still scrolls smoothly.
const LEVELS = [
  { ratio: 1.5, seats: 1, every: 1 },
  { ratio: 1.25, seats: 1, every: 1 },
  { ratio: 1, seats: 0.7, every: 1 },
  { ratio: 0.8, seats: 0.45, every: 1 },
  { ratio: 0.65, seats: 0.3, every: 2 },
];

export const createStage = (
  canvas: HTMLCanvasElement,
  pose: CameraPose,
): Stage | null => {
  const compact = Math.min(innerWidth, innerHeight) < 600;
  const engine = createEngine(canvas, { spacing: compact ? 1 : 0.62 });
  if (!engine) return null;

  const still = prefersReducedMotion();
  const scene = createScene(pose);
  const frameHooks: ((dt: number) => void)[] = [];
  const resizeHooks: (() => void)[] = [];

  let level = compact ? 1 : 0;
  const applySize = () => {
    engine.setAttendance(LEVELS[level].seats);
    // clientWidth/Height: on phones the canvas keeps its size while the
    // address bar slides in and out.
    engine.resize(
      canvas.clientWidth,
      canvas.clientHeight,
      Math.min(devicePixelRatio, LEVELS[level].ratio),
    );
  };
  applySize();

  let queued = false;
  let drawn = ""; // what a paused picture was last drawn from
  const redraw = () => {
    drawn = "";
    if (!still || queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      frameHooks.forEach((hook) => hook(0));
      engine.draw(scene);
    });
  };

  let size = `${canvas.clientWidth}x${canvas.clientHeight}`;
  addEventListener("resize", () => {
    const next = `${canvas.clientWidth}x${canvas.clientHeight}`;
    if (next === size) return;
    size = next;
    applySize();
    resizeHooks.forEach((hook) => hook());
    redraw();
  });

  const stage: Stage = {
    engine,
    scene,
    still,
    onFrame: (hook) => void frameHooks.push(hook),
    onResize: (hook) => void resizeHooks.push(hook),
    redraw,
    paused: false,
  };

  if (still) {
    scene.time = 2;
    redraw();
    return stage;
  }

  // Frame times, averaged over a second or so, decide the level.
  // The first seconds don't count: the page is still loading.
  const LOADING_MS = 2500;
  let started = 0;
  let last = 0;
  let slow = 0;
  let measured = 0;
  const watchSpeed = (ms: number) => {
    if (ms > 200) return; // the tab was in the background
    slow += ms;
    if (++measured < 50) return;
    const average = slow / measured;
    slow = measured = 0;
    if (average > 24 && level < LEVELS.length - 1) {
      level++;
      applySize();
    }
  };

  let frames = 0;
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    if (frames++ % LEVELS[level].every) return;
    const ms = now - last;
    last = now;
    if (document.hidden) return;
    if (now - started > LOADING_MS) watchSpeed(ms);
    const dt = Math.min(0.05, ms / 1000);
    if (!stage.paused) scene.time += dt;
    frameHooks.forEach((hook) => hook(stage.paused ? 0 : dt));
    if (stage.paused) {
      // Nothing to draw until the camera or the lights change.
      const next = JSON.stringify([scene.camera, scene.lights]);
      if (next === drawn) return;
      drawn = next;
    } else drawn = "";
    engine.draw(scene);
  };
  requestAnimationFrame((now) => {
    started = last = now;
    requestAnimationFrame(frame);
  });
  return stage;
};
