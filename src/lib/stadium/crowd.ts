import type { Stage } from "./stage";

// What gets 47,000 people out of their seats: a Mexican wave whenever a new
// phase of the match starts, a roar for every goal, and the pointer, which
// people near it lean towards.

const WAVE_SECONDS = 5.5; // one lap of the ground

export const createCrowd = (stage: Stage) => {
  const { scene } = stage;
  if (stage.still) return { wave: () => {}, roar: () => {} };

  let waving = 0; // seconds left
  const wave = (laps = 1) => {
    if (waving <= 0) {
      // Starts out of sight, so it arrives from the left of the main stand.
      scene.wave = 0.28;
    }
    waving = Math.max(waving, laps * WAVE_SECONDS);
  };

  let roaring = 0;
  const roar = (seconds = 2.6) => (roaring = Math.max(roaring, seconds));

  document.addEventListener("matchday:phase", () => wave(1));
  document.addEventListener("matchday:goal", () => roar());
  document.addEventListener("matchday:wave", () => wave(2));

  // The pointer, as a little unrest in the stand that follows it with a lag
  // and fades when the pointer rests.
  const cursor = { x: 0, y: 0, toX: 0, toY: 0, energy: 0 };
  if (matchMedia("(pointer: fine)").matches) {
    addEventListener(
      "pointermove",
      (e) => {
        const x = (e.clientX / innerWidth) * 2 - 1;
        const y = 1 - (e.clientY / innerHeight) * 2;
        cursor.energy = Math.min(
          1,
          cursor.energy + Math.hypot(x - cursor.toX, y - cursor.toY) * 1.6,
        );
        cursor.toX = x;
        cursor.toY = y;
      },
      { passive: true },
    );
  }
  // On touch screens a tap does the same.
  addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType === "mouse") return;
      cursor.x = cursor.toX = (e.clientX / innerWidth) * 2 - 1;
      cursor.y = cursor.toY = 1 - (e.clientY / innerHeight) * 2;
      cursor.energy = 1;
    },
    { passive: true },
  );

  stage.onFrame((dt) => {
    const ease = (rate: number) => 1 - Math.exp(-dt * rate);

    if (waving > 0) {
      waving -= dt;
      scene.wave += dt / WAVE_SECONDS;
    }
    scene.waveOn += ((waving > 0 ? 1 : 0) - scene.waveOn) * ease(5);

    if (roaring > 0) roaring -= dt;
    scene.roar +=
      ((roaring > 0 ? 1 : 0) - scene.roar) * ease(roaring > 0 ? 9 : 2);
    scene.flash = 1e-5 + scene.roar * 9e-4;
    scene.flare = 1 + scene.roar * 0.9;

    cursor.x += (cursor.toX - cursor.x) * ease(9);
    cursor.y += (cursor.toY - cursor.y) * ease(9);
    cursor.energy *= Math.exp(-dt * 0.9);
    scene.cursor = [cursor.x, cursor.y, cursor.energy];
  });

  return { wave, roar };
};
