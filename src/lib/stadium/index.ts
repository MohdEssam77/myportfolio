import type { CameraPose } from "./engine";
import { createCrowd } from "./crowd";
import { createDirector } from "./director";
import { createHeadline } from "./headline";
import { createMatch } from "./match";
import { settleStadium } from "./ready";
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
  if (!stage) return settleStadium(false);
  stage.engine.setTicker(canvas.dataset.ticker ?? "");
  createDirector(stage, pose);
  const crowd = createCrowd(stage);
  createMatch(stage, crowd.roar);

  // The floodlights follow the page's own light switch (see kickoff.ts).
  const html = document.documentElement;
  const lightsOn = () => (html.dataset.lights === "off" ? 0 : 1);
  stage.scene.lights = lightsOn();
  stage.onFrame((dt) => {
    const { scene } = stage;
    const target = lightsOn();
    // Off at once, on with the glow of warming lamps.
    scene.lights +=
      (target - scene.lights) * (1 - Math.exp(-dt * (target ? 14 : 40)));
  });

  const heading = document.querySelector<HTMLElement>("[data-tifo]");
  if (heading) {
    const headline = await createHeadline(stage, heading, pose);
    // The heading takes up its tifo height before it is measured.
    html.classList.add("stadium-on");
    const [first, ...rest] = (heading.getAttribute("aria-label") ?? "").split(
      " ",
    );
    headline.show([first, rest.join(" ")]);
  }
  html.classList.add("stadium-on");
  settleStadium(true);
};
