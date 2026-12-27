// The two places the ball visits. Loaded after the page and the ball itself.
import type { Texture } from "three";
import { createPlanet } from "./planet";
import type { Tour } from "./tour";
import { createTrack } from "./track";
import type { World } from "./types";

const texts = (tour: HTMLElement) => [...tour.querySelectorAll<HTMLElement>("[data-card]")];

export const buildWorld = (name: Tour["name"], section: HTMLElement, environment: Texture): World => {
  const cards = texts(section);
  if (name === "planet") return createPlanet(cards.map((el) => ({ scene: el.dataset.scene, label: el.dataset.label ?? "" })), environment);
  const track = createTrack(cards.map((el) => ({ scene: el.dataset.scene, img: el.querySelector("img") })), environment);
  cards.forEach((el, i) => el.toggleAttribute("data-ink", track.ink![i]));
  return track;
};
