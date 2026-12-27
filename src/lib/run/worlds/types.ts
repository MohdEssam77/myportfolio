import type { Object3D, PerspectiveCamera, Scene, Vector2, Vector3 } from "three";
import type { Screen, Spot } from "./view";

/** What a world is told about a frame, and what it answers. */
export interface Move {
  screen: Screen;
  dt: number;
  /** 0 the page, 1 fully inside the world. */
  k: number;
  leaving: boolean;
  /** Which stop, as a number that moves on: 0, 0.3, 1 … */
  u: number;
  /** The same without easing, and still at each stop. */
  leg: number;
  /** Where the ball is on the page at the nearer end. */
  spot: Spot;
  /** Canvas pixels per CSS pixel. */
  ratio: number;
  /** How much of the words is showing. */
  words: number;
  /** The pointer, -1 to 1, if there is one. */
  mouse: Vector2 | null;
  /** Where the page's sun stands, as a direction. */
  light: Vector3;
  /** Answers: the ball's place, the ground under it, how far it has rolled. */
  ball: Vector3;
  floor: number;
  roll: Vector2;
}

export interface World {
  scene: Scene;
  camera: PerspectiveCamera;
  ballRadius: number;
  /** @returns true while something moves by itself */
  update(m: Move): boolean;
  /** The visit is over. */
  leave(): void;
  clear(m: Move): { color: string; alpha: number };
  /** Stops whose words need dark ink. */
  ink?: boolean[];
  /** What starts hidden, stop by stop, for warming up. */
  all: Object3D[][];
}
