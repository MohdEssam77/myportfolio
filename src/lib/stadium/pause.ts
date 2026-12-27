import type { Stage } from "./stage";

// Everything that moves by itself can be stopped with one button (WCAG
// 2.2.2). The camera still follows the scroll, and the choice is kept.

const KEY = "matchday:paused";

export const createPause = (stage: Stage) => {
  const button = document.querySelector<HTMLButtonElement>(
    "[data-stadium-pause]",
  );
  if (!button || stage.still) return;

  const set = (paused: boolean) => {
    stage.paused = paused;
    // Stops the page's own endless animations too (global.css).
    document.documentElement.classList.toggle("motion-paused", paused);
    const label = paused ? "Play the stadium" : "Pause the stadium";
    button.setAttribute("aria-label", label);
    button.title = label;
    button.dataset.paused = `${paused}`;
    try {
      if (paused) localStorage.setItem(KEY, "1");
      else localStorage.removeItem(KEY);
    } catch {}
  };

  button.hidden = false;
  button.addEventListener("click", () => set(!stage.paused));
  document.addEventListener("matchday:pause", () => set(!stage.paused));

  let kept = false;
  try {
    kept = localStorage.getItem(KEY) === "1";
  } catch {}
  set(kept);
};
