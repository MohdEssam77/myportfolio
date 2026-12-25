import type { CameraPose } from "./engine";
import { createCrowd } from "./crowd";
import { createDirector } from "./director";
import { createHeadline } from "./headline";
import { createMatch } from "./match";
import { createStage } from "./stage";

const HERO: CameraPose = {
  eye: [0, 21, 38],
  target: [0, 17, -66],
  span: 118,
  shift: 0,
  dim: 1,
  boards: 0.12, // the hero's text stands in front of them
};

// Builds the stadium behind the page. Without WebGL2 (or a real GPU) nothing
// happens and the page keeps its painted background.
export const initStadium = async (canvas: HTMLCanvasElement) => {
  const pose = { ...HERO };
  const stage = createStage(canvas, pose);
  if (!stage) return;
  stage.engine.setTicker(canvas.dataset.ticker ?? "");
  createDirector(stage, pose);
  const crowd = createCrowd(stage);
  createMatch(stage, crowd.roar);

  const heading = document.querySelector<HTMLElement>("[data-tifo]");
  if (heading) {
    const headline = await createHeadline(stage, heading, pose);
    // The heading takes up its tifo height before it is measured.
    document.documentElement.classList.add("stadium-on");
    const [first, ...rest] = (heading.getAttribute("aria-label") ?? "").split(
      " ",
    );
    headline.show([first, rest.join(" ")]);
  }
  document.documentElement.classList.add("stadium-on");
};
