import { greetedName, splitTifo } from "./banner";
import type { createHeadline } from "./headline";
import type { Stage } from "./stage";

// What the crowd holds up, and for how long: mostly the name, now and then
// something else, and whatever a visitor asks for.

type Headline = Awaited<ReturnType<typeof createHeadline>>;
type Banner = { lines: string[]; seconds: number };

export const createProgramme = (
  stage: Stage,
  headline: Headline,
  name: string[],
  others: string[][],
) => {
  const own: Banner = { lines: name, seconds: 11 };
  const greeting = greetedName();
  // "Hello" on the upper tier, whoever the link was made for below.
  const hello: Banner | null = greeting
    ? { lines: ["Hello", greeting], seconds: 6 }
    : null;

  const loop: Banner[] = [
    ...(hello ? [hello] : []),
    own,
    ...others.map((lines) => ({ lines, seconds: 4.5 })),
  ];
  let index = 0;
  let left = loop[0].seconds;
  headline.show(loop[0].lines);

  const next = () => {
    index = (index + 1 + loop.length) % loop.length;
    left = loop[index].seconds;
    headline.show(loop[index].lines);
  };

  stage.onFrame((dt) => {
    // Banners only change where they can be seen changing.
    if (stage.still || loop.length < 2 || window.scrollY > innerHeight * 0.6)
      return;
    if (document.documentElement.classList.contains("intro")) return;
    left -= dt;
    if (left <= 0) next();
  });

  // { text } puts a visitor's words up, { greet } says hello to a single
  // name; without text the headline comes back.
  document.addEventListener("matchday:tifo", (e) => {
    const detail = (e as CustomEvent<{ text?: string; greet?: boolean } | null>)
      .detail;
    const lines = splitTifo(detail?.text ?? "");
    if (detail?.greet && lines.length === 1) lines.unshift("Hello");
    index = loop.indexOf(own) - 1; // the name is up next
    left = lines.length ? 14 : own.seconds;
    headline.show(lines.length ? lines : own.lines);
  });
};
