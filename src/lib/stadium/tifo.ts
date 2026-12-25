import { ROWS, SEAT, TIFO_COLS, around, rowSpot } from "./geometry";
import { cameraMatrices, type CameraPose } from "./engine";

// Turns a picture on the screen into cards in the stand.
//
// The picture is painted flat, in screen pixels. Every seat then looks up
// what is painted at the spot where the camera sees it, and that becomes its
// card. So the words come out straight however the stand curves, and they
// can be lined up with the page to the pixel.

const FONT = "Big Shoulders Display";
export const tifoFont = (size: number) =>
  `900 ${size}px "${FONT}", Impact, sans-serif`;

export const loadTifoFont = async () => {
  try {
    await document.fonts.load(tifoFont(40));
  } catch {}
};

export const CHALK = "#f1f7f0";
export const LIME = "#c8ff3d";
const FIELD = "#0a2c1f";

// A little air between letters, or the strokes of an M and an M would merge.
const TRACKING = 0.035;
// Only where letters stand alone: Arabic, for one, has to stay joined up.
const spaced = (text: string) => /^[\u0020-\u024f]*$/.test(text);

// Painting at half size is plenty: a card is several pixels wide.
const PAINT_SCALE = 0.5;

export const cardsFrom = (
  pose: CameraPose,
  width: number,
  height: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
): Uint8Array => {
  const canvas = document.createElement("canvas");
  const w = (canvas.width = Math.ceil(width * PAINT_SCALE));
  const h = (canvas.height = Math.ceil(height * PAINT_SCALE));
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.scale(PAINT_SCALE, PAINT_SCALE);
  paint(ctx);
  const picture = ctx.getImageData(0, 0, w, h).data;

  const { viewProj: m } = cameraMatrices(pose, width / height);
  const cards = new Uint8Array(TIFO_COLS * ROWS * 4);
  // Where the middle of a card lands in the painting; null behind the camera.
  const project = (x: number, y: number, z: number) => {
    const depth = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (depth <= 0) return null;
    return {
      x: (((m[0] * x + m[4] * y + m[8] * z + m[12]) / depth) * 0.5 + 0.5) * w,
      y: (0.5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / depth) * 0.5) * h,
    };
  };

  for (let row = 0; row < ROWS; row++) {
    const { d, y } = rowSpot(row);
    for (let col = 0; col < TIFO_COLS; col++) {
      const spot = around((col - TIFO_COLS / 2) * SEAT, d);
      const middle = project(spot.x, y + 0.5, spot.z);
      const corner = project(spot.x + spot.nz * SEAT * 0.33, y + 0.8, spot.z);
      if (!middle || !corner) continue;
      if (middle.x < 0 || middle.y < 0 || middle.x >= w || middle.y >= h)
        continue;

      // Average nine points across the card.
      const dx = corner.x - middle.x;
      const dy = corner.y - middle.y;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          const px = Math.min(
            w - 1,
            Math.max(0, Math.round(middle.x + i * dx)),
          );
          const py = Math.min(
            h - 1,
            Math.max(0, Math.round(middle.y + j * dy)),
          );
          const at = (py * w + px) * 4;
          const alpha = picture[at + 3];
          r += picture[at] * alpha;
          g += picture[at + 1] * alpha;
          b += picture[at + 2] * alpha;
          a += alpha;
        }
      }
      // Soft edges in the painting become a ragged edge of people: the
      // fainter it is, the fewer of them hold a card.
      const chance =
        ((col * 73 + row * 151 + ((col * row) % 97) * 13) % 250) + 1;
      if (a / 9 < chance) continue;
      const at = (row * TIFO_COLS + col) * 4;
      cards[at] = r / a;
      cards[at + 1] = g / a;
      cards[at + 2] = b / a;
      cards[at + 3] = 255;
    }
  }
  return cards;
};

export interface TifoLine {
  text: string;
  color: string;
  /** Screen box of the capitals, in CSS pixels. */
  left: number;
  top: number;
  height: number;
  /** Font size, and how much the letters are stretched in height. */
  size: number;
  tall: number;
}

let measuring: CanvasRenderingContext2D | null = null;
/** Width and capital height of a line, per pixel of font size. */
export const measureTifo = (text: string) => {
  measuring ??= document.createElement("canvas").getContext("2d")!;
  measuring.font = tifoFont(100);
  return {
    width:
      measuring.measureText(text.toUpperCase()).width / 100 +
      (spaced(text) ? TRACKING * (text.length - 1) : 0),
    capital: (measuring.measureText("H").actualBoundingBoxAscent || 72) / 100,
  };
};

// Words on a banner of dark cards.
export const paintLines = (
  ctx: CanvasRenderingContext2D,
  lines: TifoLine[],
) => {
  const boxes = lines.map((line) => ({
    ...line,
    width: measureTifo(line.text).width * line.size,
  }));
  ctx.save();
  ctx.fillStyle = FIELD;
  ctx.shadowColor = FIELD;
  ctx.shadowBlur = 14;
  const right = Math.max(...boxes.map((b) => b.left + b.width));
  const left = Math.min(...boxes.map((b) => b.left));
  const top = Math.min(...boxes.map((b) => b.top));
  const bottom = Math.max(...boxes.map((b) => b.top + b.height));
  const pad = 20;
  ctx.fillRect(
    left - pad,
    top - pad,
    right - left + pad * 2,
    bottom - top + pad * 2,
  );
  ctx.restore();

  for (const line of boxes) {
    ctx.save();
    ctx.translate(line.left, line.top + line.height);
    ctx.scale(1, line.tall);
    ctx.font = tifoFont(line.size);
    ctx.fillStyle = line.color;
    const text = line.text.toUpperCase();
    if (spaced(text)) {
      let x = 0;
      for (const letter of text) {
        ctx.fillText(letter, x, 0);
        x += ctx.measureText(letter).width + TRACKING * line.size;
      }
    } else {
      ctx.fillText(text, 0, 0);
    }
    ctx.restore();
  }
};
