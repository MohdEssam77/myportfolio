import type { CameraPose } from "./engine";
import { clamp, lerp, lerp3, smoothstep } from "./math";
import type { Stage } from "./stage";

// The broadcast director: every section of the page has a camera position,
// and scrolling cuts between them as one continuous crane shot. Inside a
// section the camera keeps drifting from `from` to `to`.

// `tall` is what changes on portrait screens, which see far more sky and
// grass than a TV picture does.
type Shot = {
  id: string;
  from: Partial<CameraPose>;
  to?: Partial<CameraPose>;
  tall?: Partial<CameraPose>;
};

const SHOTS: Shot[] = [
  // Straight above our own goal: the pitch as a tactics board.
  {
    id: "experience",
    from: { eye: [-60, 60, 0], target: [4, 0, 0], span: 104, dim: 0.5 },
    to: { eye: [-34, 66, 0], target: [10, 0, 0], span: 96 },
  },
  // The classic TV camera, high on the halfway line.
  {
    id: "projects",
    from: { eye: [-20, 52, 44], target: [-8, 0, 2], span: 112, dim: 0.5 },
    to: { eye: [20, 40, 48], target: [8, 0, -8], span: 104 },
    tall: { target: [0, 0, 14], span: 96 },
  },
  // Half-time: along the front row of the main stand.
  {
    id: "stats",
    from: { eye: [-26, 12, -14], target: [-10, 12, -56], span: 46, dim: 0.55 },
    to: { eye: [10, 13, -12], target: [16, 13, -56], span: 46 },
  },
  // Up to the roof and the lights, where the trophies are lifted.
  {
    id: "hackathons",
    from: { eye: [18, 4, 14], target: [40, 21, -46], span: 92, dim: 0.5 },
    to: { eye: [-18, 5, 14], target: [-34, 23, -46], span: 92 },
  },
  // What a player sees from the centre circle.
  {
    id: "about",
    from: { eye: [0, 1.7, 12], target: [0, 13, -60], span: 96, dim: 0.45 },
    to: { eye: [0, 1.7, 2], target: [0, 15, -60], span: 92 },
  },
  // Through on goal: the offer form hangs between the posts.
  {
    id: "contact",
    from: { eye: [20, 2.4, 0], target: [52.5, 2.1, 0], span: 11.6, dim: 0.42 },
    to: { eye: [28, 2.1, 0], target: [52.5, 1.9, 0], span: 10.8, dim: 0.6 },
    tall: { span: 18 },
  },
  // Full time: out over the roof.
  {
    id: "full-time",
    from: { eye: [0, 96, 150], target: [0, 4, -6], span: 236, dim: 0.75 },
  },
];

const mix = (a: CameraPose, b: CameraPose, t: number): CameraPose => ({
  eye: lerp3(a.eye, b.eye, t),
  target: lerp3(a.target, b.target, t),
  span: lerp(a.span, b.span, t),
  shift: lerp(a.shift, b.shift, t),
  dim: lerp(a.dim, b.dim, t),
  boards: lerp(a.boards, b.boards, t),
});

export const createDirector = (stage: Stage, hero: CameraPose) => {
  const root = document.documentElement;
  const full = (pose: Partial<CameraPose>, base?: CameraPose): CameraPose => ({
    ...(base ?? { ...hero, shift: 0, boards: 1 }),
    ...pose,
  });
  const shots = SHOTS.map((shot) => {
    const el = document.getElementById(shot.id);
    return {
      ...shot,
      el,
      from: full(shot.from),
      to: full(shot.from),
      top: 0,
      height: 1,
    };
  }).filter((shot) => shot.el);

  const measure = () => {
    const tall = innerHeight > innerWidth;
    for (const shot of shots) {
      const plan = SHOTS.find((s) => s.id === shot.id)!;
      shot.from = full({ ...plan.from, ...(tall && plan.tall) });
      shot.to = full({ ...plan.to, ...(tall && plan.tall) }, shot.from);
      const rect = shot.el!.getBoundingClientRect();
      shot.top = rect.top + window.scrollY;
      shot.height = rect.height;
    }
  };
  measure();
  stage.onResize(measure);
  // Switching the squad's view, or late images, move everything below.
  new ResizeObserver(() => {
    measure();
    stage.redraw();
  }).observe(document.body);

  const aim = (): { pose: CameraPose; hero: number } => {
    const y = window.scrollY;
    const vh = window.innerHeight;
    // While the hero leaves, the stand moves up with the page.
    let pose: CameraPose = { ...hero, shift: hero.shift + (y / vh) * 2 };
    let heroWeight = 1;
    shots.forEach((shot, i) => {
      // The first cut waits until the headline is on its way out.
      const start = shot.top - vh * (i === 0 ? 0.72 : 0.95);
      const t = smoothstep(start, shot.top - vh * 0.18, y);
      if (t === 0) return;
      const along = clamp((y - (shot.top - vh * 0.5)) / shot.height);
      pose = mix(pose, mix(shot.from, shot.to, along), t);
      heroWeight *= 1 - t;
    });
    return { pose, hero: heroWeight };
  };

  // The camera leans a little towards the pointer, which is what makes the
  // stand look like a place instead of a picture.
  const lean = { x: 0, y: 0, toX: 0, toY: 0 };
  if (!stage.still && matchMedia("(pointer: fine)").matches) {
    addEventListener(
      "pointermove",
      (e) => {
        lean.toX = (e.clientX / innerWidth) * 2 - 1;
        lean.toY = (e.clientY / innerHeight) * 2 - 1;
      },
      { passive: true },
    );
  }

  let current = aim().pose;
  let shade = -1;
  if (stage.still) addEventListener("scroll", stage.redraw, { passive: true });

  stage.onFrame((dt) => {
    const next = aim();
    if (stage.still) {
      // Reduced motion: the camera stays put, the light steps back
      // far enough for the text that scrolls over the same picture.
      stage.scene.camera = { ...hero, dim: 0.16 + 0.84 * next.hero };
    } else {
      const follow = 1 - Math.exp(-dt * 9);
      current = mix(current, next.pose, stage.paused ? 1 : follow);
      const drift = 1 - Math.exp(-dt * 3);
      lean.x += (lean.toX - lean.x) * drift;
      lean.y += (lean.toY - lean.y) * drift;
      const reach = current.span * 0.014;
      const [x, y, z] = current.eye;
      const along = current.eye[0] < -20 && Math.abs(current.eye[2]) < 1; // looking down the pitch
      stage.scene.camera = {
        ...current,
        eye: along
          ? [x, y - lean.y * reach, z + lean.x * reach]
          : [x + lean.x * reach, y - lean.y * reach * 0.6, z],
      };
    }
    const heroShade = Math.round(next.hero * 50) / 50;
    if (heroShade !== shade) {
      shade = heroShade;
      root.style.setProperty("--hero-shade", `${shade}`);
    }
  });
};
