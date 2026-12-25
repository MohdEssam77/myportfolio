import type { CameraPose } from "./engine";
import { createStage } from "./stage";

const HERO: CameraPose = {
  eye: [0, 21, 38],
  target: [0, 17, -66],
  span: 118,
  shift: 0,
  dim: 0.5,
};

// Builds the stadium behind the page. Without WebGL2 (or a real GPU) nothing
// happens and the page keeps its painted background.
export const initStadium = (canvas: HTMLCanvasElement) => {
  const stage = createStage(canvas, { ...HERO });
  if (!stage) return null;

  stage.engine.setTicker(canvas.dataset.ticker ?? "");
  document.documentElement.classList.add("stadium-on");
  return stage;
};
