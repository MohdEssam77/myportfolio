import Lenis from "lenis";

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let lenis: Lenis | null = null;

// Smooth scrolling. Skipped for reduced motion and coarse pointers, where
// native scrolling feels better.
export const initSmoothScroll = () => {
  if (lenis || prefersReducedMotion() || window.matchMedia("(pointer: coarse)").matches) return;
  lenis = new Lenis({ anchors: true, autoRaf: true, allowNestedScroll: true });
};

/** The whole run backwards, from the goal to kick-off. Any input stops it. */
export const replay = () => {
  const from = window.scrollY;
  if (prefersReducedMotion()) return window.scrollTo({ top: 0 });
  const time = 9000;
  const start = performance.now();
  const root = document.documentElement;
  let live = true;
  const stop = () => (live = false);
  const events = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
  events.forEach((e) => addEventListener(e, stop, { once: true, passive: true }));
  lenis?.stop();
  root.style.scrollBehavior = "auto";
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / time);
    const ease = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    if (live) window.scrollTo(0, from * (1 - ease));
    if (live && t < 1) return requestAnimationFrame(step);
    events.forEach((e) => removeEventListener(e, stop));
    root.style.scrollBehavior = "";
    lenis?.start();
  };
  requestAnimationFrame(step);
};

// Looping clips (converted GIFs) play only while visible, and never under
// reduced motion, where they show their first frame.
export const initAutoplayVideos = () => {
  const videos = document.querySelectorAll<HTMLVideoElement>("video[data-autoplay]");
  if (prefersReducedMotion() || !("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      const video = target as HTMLVideoElement;
      if (isIntersecting) void video.play().catch(() => {});
      else video.pause();
    });
  });
  videos.forEach((v) => observer.observe(v));
};
