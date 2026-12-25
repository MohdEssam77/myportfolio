import { cameraMatrices, type CameraPose } from "./engine";
import {
  LOWER_ROWS,
  RAIL,
  ROWS,
  TIFO_COLS,
  UPPER_ROWS,
  rowSpot,
} from "./geometry";
import type { Stage } from "./stage";
import {
  CHALK,
  LIME,
  cardsFrom,
  loadTifoFont,
  measureTifo,
  paintLines,
  type TifoLine,
} from "./tifo";

// The page's <h1>, held up by the crowd: one line per tier. The real heading
// stays in the page (transparent) and decides where the letters go; the
// camera then slides until the gap between the tiers sits between the lines.

const NO_CARDS = new Uint8Array(TIFO_COLS * ROWS * 4);

const TALL = 1.28; // tifo letters stand a little taller than the font's

/** Screen y (NDC) of a row of the main stand. */
const rowY = (pose: CameraPose, aspect: number, row: number, up: number) => {
  const { viewProj: m } = cameraMatrices(pose, aspect);
  const { d, y } = rowSpot(row);
  const z = -(RAIL.z + d);
  return (
    (m[5] * (y + up) + m[9] * z + m[13]) / (m[7] * (y + up) + m[11] * z + m[15])
  );
};

export const createHeadline = async (
  stage: Stage,
  heading: HTMLElement,
  pose: CameraPose,
) => {
  await loadTifoFont();
  const { engine, scene } = stage;
  const root = document.documentElement;
  const canvas = engine.gl.canvas as HTMLCanvasElement;
  let words: string[] = [];
  let middle = 0; // NDC y of the gap between the tiers, before any shift

  const layout = (animate: boolean) => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const aspect = width / height;
    const flat = { ...pose, shift: 0 };

    // The two tiers and the LED ribbon between them, in pixels.
    const px = (ndc: number) => (ndc * height) / 2;
    const upperTop = rowY(flat, aspect, 0, 1);
    const upperEnd = rowY(flat, aspect, UPPER_ROWS - 1, 0);
    const lowerTop = rowY(flat, aspect, UPPER_ROWS, 1);
    const lowerEnd = rowY(flat, aspect, ROWS - 1, 0);
    middle = (upperEnd + lowerTop) / 2;
    const rowPx = px(upperTop - upperEnd) / UPPER_ROWS;
    const gap = px(upperEnd - lowerTop) + rowPx * 3;
    const tier = Math.min(
      px(upperTop - upperEnd) - rowPx * 4,
      px(lowerTop - lowerEnd) - (rowPx * 3 * LOWER_ROWS) / UPPER_ROWS,
    );

    // The biggest letters that fit the column, the tier and the window.
    const box = heading.clientWidth;
    const measures = words.map(measureTifo);
    const widest = Math.max(...measures.map((m) => m.width));
    const capital = measures[0].capital;
    const cap = Math.min((box / widest) * capital * TALL, tier, height * 0.175);
    const size = cap / capital / TALL;

    root.style.setProperty(
      "--headline-height",
      `${Math.round(cap * 2 + gap)}px`,
    );
    const rect = heading.getBoundingClientRect();
    // As laid out at the top of the page, where the crowd is lined up.
    const top = rect.top + window.scrollY;
    pose.shift = 1 - ((top + rect.height / 2) / height) * 2 - middle;

    const lines: TifoLine[] = words.map((text, i) => ({
      text,
      color: i === 0 ? CHALK : LIME,
      left: rect.left,
      top: i === 0 ? top : top + rect.height - cap,
      height: cap,
      size,
      tall: TALL,
    }));
    engine.setTifo(
      cardsFrom(pose, width, height, (ctx) => paintLines(ctx, lines)),
    );
    scene.flip = animate ? 0 : 99;
    stage.redraw();
  };

  stage.onResize(() => layout(false));
  stage.onFrame((dt) => (scene.flip += stage.paused ? 99 : dt));

  // The kick-off starts with every card down; they go up with the lights.
  let next: string[] | null = null;
  const inTheDark = () => root.classList.contains("intro");
  document.addEventListener("matchday:kickoff", () => {
    if (next) words = next;
    next = null;
    layout(true);
  });

  return {
    /** Up to two words, or lines, for the crowd to spell. */
    show: (lines: string[], animate = true) => {
      if (inTheDark()) {
        next = lines;
        // Take up the space already, so nothing jumps when they go up.
        words = lines;
        layout(false);
        engine.setTifo(NO_CARDS);
        return;
      }
      words = lines;
      layout(animate && !stage.still);
    },
  };
};
