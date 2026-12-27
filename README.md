<div align="center">

# Mohammed Halboup, portfolio

**One ball, one run.** The page is a football pitch, and scrolling is a left winger's run down it.

[Live site](https://myportfolio-beta-cyan.vercel.app/) · [GitHub](https://github.com/MohdEssam77) · [Email](mailto:mohammedhalboub23@gmail.com)

</div>

## What happens

A single 3D football rolls through the page as you scroll. Twice it leaves the page for a world of its own.

| Section | The ball |
|---------|----------|
| **Kick-off** | Drops onto the grass in front of the name. Scrolling lifts the camera until the pitch is the page, and the ball ploughs through the letters. |
| **Experience** | The pitch curls up into a small planet at night. The ball rolls around it, and every job is a place that pops up when it arrives: an office built like a full stack, the Saar la carte restaurant, the SaarValley farm. |
| **Projects** | One long marble run. Every project is a machine that does to the ball what the project really does: Abdoh's logo wakes up and talks when the ball lands on its button, three agents pass it on for Codoh, a crane picks it up, a cable car takes it over the Alps, and Q-Wordle sends it both ways at once. Each has a world of its own colour, which bursts out of the ball on the way there. After the last one the ball's leather flies off: it is gold inside. |
| **Hackathons** | The golden ball bounces from result to result, and each number turns gold, silver or bronze when it lands. |
| **About** | The panels fly back and close around the gold. |
| **Contact** | The page tips back and becomes a real pitch with a goal. Click the goal to shoot. Sending the form scores too. "Watch the replay" plays the whole run backwards. |

Move the pointer at the ball to try a tackle. It gets away.

## Change the content

Everything you can read on the site is in **[`src/config/index.ts`](src/config/index.ts)**. Add a project, a job or a hackathon there and the layout, the ball's route and both worlds follow by themselves.

```ts
projects: [
  {
    name: "Project name",
    summary: "What it does, in a sentence or two.",
    image: "/project.png",                       // file in src/assets/content/
    scene: "voice",                              // optional, its machine (see below)
    tech: ["TypeScript", "React"],               // optional
    linkPreview: "https://your-live-demo.com",   // optional, shown as "Try it"
    linkSource: "https://github.com/you/repo",   // optional, shown as "Code"
  },
],

experience: [
  {
    company: "Company",
    position: "Your role",
    startDate: "January, 2026",
    endDate: "Present",
    summary: ["One point", "Another point"],
    scene: "office",                             // optional, its place on the planet
  },
],

hackathons: [
  {
    name: "Hackathon",
    location: "City, Country",
    summary: "What you built.",
    rank: "Winner (1st Place)",                  // the number is painted on the pitch
    images: ["/photo1.jpeg", "/photo2.jpeg"],    // up to three are shown
    link: "https://github.com/you/repo",         // optional
    preview: "https://your-live-demo.com",       // optional
  },
],
```

- The machines for projects are `voice`, `team`, `market`, `post`, `alps`, `town`, `site`, `juggler`, `oasis` and `quantum`. Each also sets the colour of its world. Without `scene`, the project's picture goes up on a big board.
- The places for jobs are `office`, `restaurant` and `farm`. Without `scene`, a job gets a clubhouse with a flag. The sign shows the short name of the company, or what was built there.
- To make a new one, add a function to `src/lib/run/worlds/machines.ts` (projects) or `places.ts` (jobs) and its name to `src/types/index.ts`.
- Put pictures in `src/assets/content/` and refer to them as `"/name.png"`. They are resized at build time.
- Project pictures are for the flat version of the page and are cut to 1600 × 1386 px, so keep the subject in the middle.
- To play a GIF as video, add `public/media/<name>.webm`, `.mp4` and a `.webp` still, and list the name in `src/lib/media.ts`.
- The resume is the PDF named in `SITE_CONFIG.resume`.
- The number printed on the ball is `hero.shirtNumber`.

## Run it

Needs [Node.js](https://nodejs.org/) 18 or newer and [pnpm](https://pnpm.io/).

```bash
pnpm install
pnpm dev       # http://localhost:4321
pnpm build     # type check and production build
```

The contact form sends mail through [Resend](https://resend.com). It needs `RESEND_API_KEY` in the environment.

## How it works

Built with [Astro](https://astro.build), [Tailwind CSS](https://tailwindcss.com), [three.js](https://threejs.org) and [Lenis](https://lenis.darkroom.engineering). Type is [Archivo](https://github.com/Omnibus-Type/Archivo).

| File | Job |
|------|-----|
| `src/lib/run/stage.ts` | Scene, camera moves and the frame loop |
| `src/lib/run/route.ts` | The ball's path, read from `<i data-ball>` markers in the sections |
| `src/lib/run/worlds/planet.ts` | Experience: the planet, with its places in `places.ts` |
| `src/lib/run/worlds/track.ts` | Projects: the marble run, with the machines in `machines.ts` |
| `src/lib/run/worlds/tour.ts` | What you see where while scrolling through a world |
| `src/lib/run/worlds/kit.ts` | Shapes and materials the models are built from |
| `src/lib/run/panels.ts` | The 32 panels of the ball |
| `src/lib/run/shell.ts` | Panels bursting off the ball and coming back |
| `src/lib/run/letters.ts` | Letters that get shoved aside and spring back |
| `src/lib/run/goal.ts` | Goal, net and shots |
| `src/lib/run/trail.ts` | The painted line |
| `src/lib/run/looks.ts` | Light and materials |
| `src/lib/fit.ts` | Fits every painted word to the full width at build time |

- Text is always real HTML. The 3D camera and the page's CSS perspective are the same camera, so both line up.
- A world starts with exactly the page's own view of the ball, so the change from page to world can't be seen.
- The 3D code loads after the page, the worlds after the ball. Outside the worlds, nothing is drawn while nothing moves.
- With reduced motion, no JavaScript or no WebGL 2, the page is flat, shorter and complete, and three.js is never downloaded.
