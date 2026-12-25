// Which players understand each other: projects that share technology. No
// DOM in here; it runs while the site is built.

export interface Link {
  to: number;
  shared: string[];
}

interface Player {
  tech?: string[];
  linkSource?: string;
}

/** For every player, who they link up with, strongest link first. */
export const chemistry = (players: Player[]): Link[][] => {
  const uses = new Map<string, number>();
  players.forEach((p) =>
    p.tech?.forEach((t) => uses.set(t, (uses.get(t) ?? 0) + 1)),
  );
  // What most of the squad speaks (Python) says nothing about a pair.
  const telling = (tech: string) => uses.get(tech)! <= players.length / 2;

  return players.map((me, i) =>
    players
      .map((other, to) => ({
        to,
        shared:
          to === i
            ? []
            : (me.tech ?? []).filter(
                (t) => telling(t) && other.tech?.includes(t),
              ),
      }))
      .filter((link) => link.shared.length)
      .sort((a, b) => b.shared.length - a.shared.length),
  );
};

/** Pairs that live in the same repository and work as one. */
export const duos = (players: Player[]): [number, number][] =>
  players.flatMap((a, i) =>
    players.flatMap((b, k) =>
      k > i && a.linkSource && a.linkSource === b.linkSource
        ? [[i, k] as [number, number]]
        : [],
    ),
  );
