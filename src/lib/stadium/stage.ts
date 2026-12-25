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

// Pixel density steps, best first. A device that can't keep up moves down.
const RATIOS = [1.5, 1.25, 1, 0.8, 0.65];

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

  let step = compact ? 1 : 0;
  const applySize = () => {
    // clientWidth/Height: on phones the canvas keeps its size while the
    // address bar slides in and out.
    engine.resize(
      canvas.clientWidth,
      canvas.clientHeight,
      Math.min(devicePixelRatio, RATIOS[step]),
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

  // Frame times, averaged over a second or so, decide the pixel density.
  let last = 0;
  let slow = 0;
  let measured = 0;
  const watchSpeed = (ms: number) => {
    if (ms > 200) return; // the tab was in the background
    slow += ms;
    if (++measured < 50) return;
    const average = slow / measured;
    slow = measured = 0;
    if (average > 24 && step < RATIOS.length - 1) {
      step++;
      applySize();
    }
  };

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const ms = now - last;
    last = now;
    if (document.hidden) return;
    watchSpeed(ms);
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
    last = now;
    requestAnimationFrame(frame);
  });
  return stage;
};
