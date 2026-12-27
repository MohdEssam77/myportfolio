// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import vercel from "@astrojs/vercel";

// https://astro.build/config
export default defineConfig({
  site: "https://myportfolio-beta-cyan.vercel.app",
  // Site stays static; only routes that set `export const prerender = false`
  // (e.g. the contact API) run as Vercel serverless functions.
  adapter: vercel(),
  vite: {
    plugins: [tailwindcss()],
    // The ball is loaded after the page. Without this list, the dev server only
    // discovers these packages during the first visit.
    optimizeDeps: {
      include: [
        "lenis",
        "three",
        "three/examples/jsm/geometries/RoundedBoxGeometry.js",
        "three/examples/jsm/utils/BufferGeometryUtils.js",
      ],
    },
  },
});
