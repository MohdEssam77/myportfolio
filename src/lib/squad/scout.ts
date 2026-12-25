import { ELSEWHERE, TERMS, type Term } from "../../config/scouting";

// Reads a job ad and says who should play. Runs in the visitor's browser;
// the text never leaves the page.

/** What the site can show, handed over by Projects.astro. */
export interface Dossier {
  /** Tags of every project, by squad index. */
  tech: string[][];
  resume: string[];
  languages: Record<string, string>;
  /** Company per role, by exact position. */
  roles: Record<string, string>;
}

export interface Ask {
  name: string;
  players: number[];
  /** Evidence that isn't a project: a role, the resume, a language level. */
  note?: string;
}

export interface Report {
  asks: Ask[]; // with evidence, in the order they matter
  missing: string[];
  team: number[]; // best first
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const mentions = (text: string, { name, find }: Term) =>
  (find ?? new RegExp(`(?<![\\w-])${escape(name)}(?![\\w-])`, "i")).test(text);

const MIN_TEAM = 2; // a pass needs two
const MAX_TEAM = 5;

export const scout = (text: string, dossier: Dossier): Report => {
  const known = new Map(TERMS.map((t) => [t.name, t]));
  const names = new Set([
    ...dossier.tech.flat(),
    ...dossier.resume,
    ...known.keys(),
  ]);

  const asks: Ask[] = [];
  const score = dossier.tech.map(() => 0);
  for (const name of names) {
    const term = known.get(name) ?? { name };
    if (!mentions(text, term)) continue;
    const proof = [name, ...(term.covers ?? [])];
    const players = dossier.tech.flatMap((tags, i) =>
      tags.some((t) => proof.includes(t)) ? [i] : [],
    );
    const level = dossier.languages[name];
    const role = term.role && dossier.roles[term.role];
    const note =
      level ??
      role ??
      (proof.some((p) => dossier.resume.includes(p)) ? "resume" : undefined);
    if (!players.length && !note) continue;
    asks.push({ name, players, note });
    // An exact, rare skill says more about a project than a broad one.
    players.forEach((i) => {
      const exact = dossier.tech[i].includes(name);
      score[i] += (exact ? 2 : 1) / Math.sqrt(players.length);
    });
  }

  const ranked = score
    .map((points, player) => ({ player, points }))
    .filter((p) => p.points > 0)
    .sort((a, b) => b.points - a.points || a.player - b.player);
  const bar = (ranked[0]?.points ?? 0) * 0.4;

  return {
    asks: asks.sort((a, b) => b.players.length - a.players.length),
    missing: ELSEWHERE.filter((t) => mentions(text, t)).map((t) => t.name),
    team: ranked
      .filter((p, rank) => rank < MIN_TEAM || p.points >= bar)
      .slice(0, MAX_TEAM)
      .map((p) => p.player),
  };
};

/** "a, b and c" */
export const listed = (items: string[]) =>
  items.length < 2
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/** A link that opens the site with this line-up already picked. */
export const lineupLink = (asks: string[]) => {
  const url = new URL("/", window.location.origin);
  const guest = new URLSearchParams(window.location.search).get("for");
  if (guest) url.searchParams.set("for", guest);
  url.searchParams.set("team", asks.join(","));
  return url.href;
};

export const linkedTeam = () =>
  (new URLSearchParams(window.location.search).get("team") ?? "")
    .slice(0, 400)
    .replaceAll(",", ", ");
