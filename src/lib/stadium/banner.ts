// What visitors may ask the crowd to spell, and how it is split over the
// two tiers. No DOM and no WebGL in here.

export const MAX_TIFO = 24;

/** The text as it may go up: one line, no control characters, not too long. */
export const cleanTifo = (text: string) =>
  [
    ...text
      .normalize("NFC")
      .replace(/[\p{C}\s]+/gu, " ")
      .trim(),
  ]
    .slice(0, MAX_TIFO)
    .join("")
    .trim();

/** One or two lines, as evenly long as the words allow. */
export const splitTifo = (text: string): string[] => {
  const words = cleanTifo(text).split(" ").filter(Boolean);
  if (words.length < 2) return words;
  let best: string[] = [];
  let bestLength = Infinity;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const length = Math.max(...lines.map((l) => l.length));
    if (length < bestLength) {
      best = lines;
      bestLength = length;
    }
  }
  return best;
};

/** A link that makes the crowd greet someone by name. */
export const greetingLink = (name: string) => {
  const url = new URL("/", window.location.origin);
  url.searchParams.set("for", cleanTifo(name));
  return url.href;
};

export const greetedName = () =>
  cleanTifo(new URLSearchParams(window.location.search).get("for") ?? "");
