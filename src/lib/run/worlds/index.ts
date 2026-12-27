// The two places the ball visits. Loaded after the page and the ball itself.
import type { Texture } from "three";
import { createHive } from "./hive";
import { createPlanet } from "./planet";
import type { Tour } from "./tour";
import type { World } from "./types";

const texts = (tour: HTMLElement) => [...tour.querySelectorAll<HTMLElement>("[data-card]")];

export const buildWorld = (name: Tour["name"], section: HTMLElement, environment: Texture): World =>
  name === "planet"
    ? createPlanet(texts(section).map((el) => ({ scene: el.dataset.scene, label: el.dataset.label ?? "" })), environment)
    : createHive(texts(section).map((el) => ({ scene: el.dataset.scene, img: el.querySelector("img") })), environment);
