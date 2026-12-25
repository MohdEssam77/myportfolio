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

/** Height of the capitals if a line has to fit `width` pixels. */
const capThatFits = (text: string, width: number) => {
  const { width: per, capital } = measureTifo(text);
  return (width / per) * capital * TALL;
};

const middleOf = (cards: Uint8Array) => {
  let from = TIFO_COLS;
  let to = 0;
  for (let i = 3; i < cards.length; i += 4) {
    if (!cards[i]) continue;
    const col = ((i - 3) / 4) % TIFO_COLS;
    from = Math.min(from, col);
    to = Math.max(to, col);
  }
  return from > to ? TIFO_COLS / 2 : (from + to) / 2;
};

export const createHeadline = async (
  stage: Stage,
  heading: HTMLElement,
  pose: CameraPose,
  name: string[],
) => {
  await loadTifoFont();
  const { engine, scene } = stage;
  const root = document.documentElement;
  const canvas = engine.gl.canvas as HTMLCanvasElement;
  let words = name;

  // Where the letters go, one slot per tier. The name decides it, so other
  // banners never move the page around.
  let slot = { left: 0, width: 1, cap: 1, tops: [0, 0] };

  const place = () => {
    const height = canvas.clientHeight;
    const aspect = canvas.clientWidth / height;
    const flat = { ...pose, shift: 0 };

    // The two tiers and the LED ribbon between them, in pixels.
    const px = (ndc: number) => (ndc * height) / 2;
    const upperTop = rowY(flat, aspect, 0, 1);
    const upperEnd = rowY(flat, aspect, UPPER_ROWS - 1, 0);
    const lowerTop = rowY(flat, aspect, UPPER_ROWS, 1);
    const lowerEnd = rowY(flat, aspect, ROWS - 1, 0);
    const middle = (upperEnd + lowerTop) / 2;
    const rowPx = px(upperTop - upperEnd) / UPPER_ROWS;
    const gap = px(upperEnd - lowerTop) + rowPx * 3;
    const tier = Math.min(
      px(upperTop - upperEnd) - rowPx * 4,
      px(lowerTop - lowerEnd) - (rowPx * 3 * LOWER_ROWS) / UPPER_ROWS,
    );

    // The biggest capitals that fit the column, the tier and the window.
    const width = heading.clientWidth;
    const cap = Math.min(
      ...name.map((w) => capThatFits(w, width)),
      tier,
      height * 0.175,
    );
    root.style.setProperty(
      "--headline-height",
      `${Math.round(cap * 2 + gap)}px`,
    );

    // As laid out at the top of the page, where the crowd is lined up.
    const rect = heading.getBoundingClientRect();
    const top = rect.top + window.scrollY;
    slot = {
      left: rect.left,
      width,
      cap,
      tops: [top, top + rect.height - cap],
    };
    pose.shift = 1 - ((top + rect.height / 2) / height) * 2 - middle;
  };

  const raise = (animate: boolean) => {
    const lines: TifoLine[] = words.slice(0, 2).map((text, i) => {
      const cap = Math.min(slot.cap, capThatFits(text, slot.width));
      return {
        text,
        color: i === 0 ? CHALK : LIME,
        left: slot.left,
        top: slot.tops[i] + (slot.cap - cap) / 2,
        height: cap,
        size: cap / measureTifo(text).capital / TALL,
        tall: TALL,
      };
    });
    const cards = lines.length
      ? cardsFrom(pose, canvas.clientWidth, canvas.clientHeight, (ctx) =>
          paintLines(ctx, lines),
        )
      : NO_CARDS;
    engine.setTifo(cards);
    scene.flip = animate ? 0 : 99;
    // The change spreads from the middle of the words.
    scene.flipFrom = middleOf(cards);
    stage.redraw();
  };

  stage.onResize(() => {
    place();
    raise(false);
  });
  stage.onFrame((dt) => {
    scene.flip = stage.paused ? 99 : scene.flip + dt;
  });

  // The kick-off starts with every card down; they go up with the lights.
  const inTheDark = () => root.classList.contains("intro");
  document.addEventListener("matchday:kickoff", () => raise(!stage.still));

  // The heading takes up its tifo height before it is measured.
  root.classList.add("stadium-on");
  place();

  return {
    /** Up to two lines for the crowd to spell. */
    show: (lines: string[]) => {
      words = lines;
      if (!inTheDark()) raise(!stage.still);
    },
  };
};
