import { prefersReducedMotion } from "@lib/motion";
import type { Link } from "./chemistry";

// The lines on the squad pitch: the pass between a duo, the chemistry of the
// player under the pointer, and a passing move through a picked team. Both
// pitches (landscape for desktop, portrait for phones) are drawn the same.

export interface Slot {
  x: number;
  y: number;
}

type Point = [number, number];

const SVG = "http://www.w3.org/2000/svg";
const PASS_MS = 420;

const make = <K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | number>,
) => {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes))
    node.setAttribute(name, `${value}`);
  return node;
};

export const createBoard = (
  squad: HTMLElement,
  slots: Slot[],
  links: Link[][],
  duos: [number, number][],
) => {
  const pitches = [
    ...squad.querySelectorAll<SVGSVGElement>("[data-links]"),
  ].map((svg) => ({ svg, tall: svg.dataset.links === "portrait" }));

  let positions = slots;
  let focus = -1; // the player whose chemistry is shown
  let team: number[] = [];
  let settle = 0;

  type Pitch = (typeof pitches)[number];
  const size = ({ svg }: Pitch): Point => [svg.clientWidth, svg.clientHeight];
  // Same maths as the players' own left/top in Projects.astro.
  const spot = (pitch: Pitch, player: number): Point => {
    const [w, h] = size(pitch);
    const { x, y } = positions[player];
    // The circle sits above its name tag, so a little over the middle.
    return pitch.tall
      ? [(x / 100) * w, (y / 100) * h - 12]
      : [((100 - y) / 100) * w, (x / 100) * h - 17];
  };

  const line = (from: Point, to: Point, className: string) =>
    make("line", {
      x1: from[0],
      y1: from[1],
      x2: to[0],
      y2: to[1],
      class: className,
      pathLength: 1,
    });

  const drawDuos = (pitch: Pitch) =>
    duos.forEach(([a, b]) => {
      const [from, to] = [spot(pitch, a), spot(pitch, b)];
      const pass = make("line", {
        x1: from[0],
        y1: from[1],
        x2: to[0],
        y2: to[1],
        class: "link-duo",
      });
      pitch.svg.append(pass);
    });

  const drawChemistry = (pitch: Pitch) => {
    const from = spot(pitch, focus);
    links[focus].forEach(({ to, shared }) => {
      const end = spot(pitch, to);
      const node = line(from, end, "link-chemistry");
      node.style.strokeWidth = `${Math.min(5, 1 + shared.length)}`;
      const label = make("text", {
        x: (from[0] + end[0]) / 2,
        y: (from[1] + end[1]) / 2 + 4,
        class: "link-label",
      });
      label.textContent =
        shared[0] + (shared.length > 1 ? ` +${shared.length - 1}` : "");
      pitch.svg.append(node, label);
    });
  };

  // The team plays it out from the back and the last one shoots.
  const drawMove = (pitch: Pitch, animate: boolean) => {
    const [w, h] = size(pitch);
    const points = team.map((player) => spot(pitch, player));
    const goal: Point = pitch.tall ? [w / 2, h * 0.03] : [w * 0.98, h / 2];
    const path = [...points, goal];
    path.slice(1).forEach((to, i) => {
      const shot = i === path.length - 2;
      const node = line(path[i], to, shot ? "link-shot" : "link-pass");
      if (animate)
        node.animate(
          { strokeDasharray: ["0 1", "1 0"], opacity: [1, 1] },
          {
            duration: PASS_MS,
            delay: i * PASS_MS,
            fill: "backwards",
            easing: "ease-in-out",
          },
        );
      pitch.svg.append(node);
    });
    if (!animate) return;
    const ball = make("circle", { r: 7, class: "link-ball" });
    ball.animate(
      path.map(([x, y]) => ({
        transform: `translate(${x}px, ${y}px)`,
        easing: "ease-in-out",
      })),
      { duration: PASS_MS * (path.length - 1), fill: "forwards" },
    ).onfinish = () => ball.remove();
    pitch.svg.append(ball);
  };

  const draw = (animate = false) => {
    const { chemistry } = squad.dataset;
    if ((focus >= 0) !== (chemistry === "on"))
      squad.dataset.chemistry = focus >= 0 ? "on" : "off";
    for (const pitch of pitches) {
      const [w, h] = size(pitch);
      pitch.svg.replaceChildren();
      if (!w) continue; // the other pitch is the one on screen
      pitch.svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      if (focus >= 0) drawChemistry(pitch);
      else if (team.length) drawMove(pitch, animate);
      else drawDuos(pitch);
    }
  };

  const observer = new ResizeObserver(() => draw());
  pitches.forEach(({ svg }) => observer.observe(svg));

  return {
    /** Show who a player links up with; -1 for nobody. */
    focus: (player: number) => {
      if (player === focus) return;
      focus = player >= 0 && links[player]?.length ? player : -1;
      draw();
    },
    /** The players run to new places; the lines wait for them. */
    move: (next: Slot[]) => {
      positions = next;
      squad.dataset.moving = "";
      clearTimeout(settle);
      settle = window.setTimeout(
        () => {
          delete squad.dataset.moving;
          draw();
        },
        prefersReducedMotion() ? 0 : 1100,
      );
    },
    /** A passing move through these players. Returns how long it takes. */
    play: (players: number[]) => {
      team = [...players].sort((a, b) => positions[b].y - positions[a].y);
      const animate = !prefersReducedMotion();
      draw(animate);
      return animate ? team.length * PASS_MS : 0;
    },
  };
};
