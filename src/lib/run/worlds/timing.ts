// How far a visitor scrolls through a world, in screens. The sections use it to
// set their height and the stage to place the camera, so both always agree.
export interface Timing {
  /** From the page into the world, and back out. */
  into: number;
  out: number;
  /** Standing still at the first and the last stop. */
  hold: number;
  /** From one stop to the next. */
  step: number;
  /** Between two stops (0 to 1): when the ball sets off and arrives. */
  roll: [number, number];
  /** How far from a stop its words start to go, and are gone. */
  words: [number, number];
}
/** Before and after: the page's own ball, standing still. */
export const EDGE = 0.35;

export const TIMING = {
  planet: { into: 1.05, out: 0.95, hold: 0.4, step: 1.35, roll: [0.24, 0.8], words: [0.29, 0.43] },
  track: { into: 1, out: 1.2, hold: 0.36, step: 1.45, roll: [0.26, 0.8], words: [0.15, 0.24] },
} satisfies Record<string, Timing>;
export type WorldName = keyof typeof TIMING;

/** Length of the whole visit. */
export const screens = (name: WorldName, stops: number) => {
  const { into, out, hold, step } = TIMING[name];
  return EDGE * 2 + into + out + hold * 2 + Math.max(0, stops - 1) * step;
};
