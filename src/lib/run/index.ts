// Starts the ball once the page is readable. Everything it needs is loaded
// here, so visitors without WebGL or with reduced motion download none of it.
const root = document.documentElement;

export const run = async () => {
  if (!root.classList.contains("run")) return;
  if (!document.querySelector("[data-ball]")) return root.classList.remove("run");
  const canvas = document.createElement("canvas");
  canvas.className = "run-stage";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  try {
    const [{ startRun }] = await Promise.all([
      import("./stage"),
      // Letters are measured in this font. Without it, the fallback will do.
      document.fonts.load('900 100px "Archivo Variable"').catch(() => []),
    ]);
    startRun(canvas);
  } catch (error) {
    // No graphics after all: fall back to the flat page.
    console.warn("The ball stays in the bag:", error);
    canvas.remove();
    root.classList.remove("run");
  }
};
