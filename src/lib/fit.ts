// Every painted word is exactly as wide as the pitch. Archivo has a width axis
// (62–125 %), so a short word is set wide and a long one narrow, at the same
// cap height. The advance widths below are Archivo Black's, per 1000 em, which
// lets the size be worked out at build time: no script, no layout shift.

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-&.";
const AXIS: [stretch: number, widths: number[]][] = [
  [62, [530, 498, 513, 509, 462, 402, 543, 513, 263, 453, 510, 432, 705, 518, 554, 485, 554, 509, 469, 475, 503, 490, 729, 500, 481, 475, 444, 371, 427, 440, 435, 437, 445, 396, 432, 445, 240, 566, 222]],
  [75, [615, 594, 604, 601, 551, 493, 642, 622, 299, 526, 620, 512, 796, 626, 649, 566, 649, 601, 556, 559, 616, 589, 822, 595, 583, 559, 520, 472, 509, 518, 514, 516, 521, 489, 512, 521, 272, 676, 260]],
  [87.5, [696, 686, 691, 690, 636, 580, 738, 728, 334, 597, 727, 590, 884, 729, 741, 644, 741, 690, 639, 641, 724, 683, 911, 687, 680, 641, 594, 570, 588, 592, 591, 591, 594, 578, 590, 594, 302, 783, 296]],
  [100, [778, 778, 778, 778, 722, 667, 833, 833, 369, 667, 833, 667, 972, 833, 833, 722, 833, 778, 722, 722, 833, 778, 1000, 778, 778, 722, 667, 667, 667, 667, 667, 667, 667, 667, 667, 667, 333, 889, 333]],
  [112.5, [866, 854, 859, 856, 791, 737, 923, 921, 382, 716, 911, 727, 1075, 920, 921, 794, 921, 861, 802, 800, 911, 858, 1115, 870, 872, 800, 739, 699, 738, 740, 743, 740, 741, 711, 748, 741, 375, 977, 357]],
  [125, [954, 930, 939, 933, 860, 807, 1012, 1009, 395, 764, 988, 786, 1178, 1007, 1008, 865, 1008, 943, 882, 877, 989, 938, 1230, 961, 966, 877, 811, 731, 809, 813, 819, 813, 815, 755, 828, 815, 416, 1065, 381]],
];
const CAP = 0.6875;

const advance = (word: string, widths: number[]) =>
  [...word.normalize("NFD").toUpperCase()]
    .filter((c) => !/\p{M}/u.test(c))
    .reduce((sum, c) => sum + (widths[GLYPHS.indexOf(c)] ?? 700), 0) / 1000;

/**
 * Sets `word` to the full width of the field.
 * @param ratio wished cap height, as a share of the field's width
 * @returns font size (share of the field's width) and font-stretch (%)
 */
export const fit = (word: string, ratio: number) => {
  const size = ratio / CAP;
  const steps = AXIS.map(([stretch, widths]) => ({ stretch, width: advance(word, widths) }));
  const wanted = 1 / size;
  const first = steps[0];
  const last = steps[steps.length - 1];
  if (wanted <= first.width) return { size: 1 / first.width, stretch: first.stretch };
  if (wanted >= last.width) return { size: 1 / last.width, stretch: last.stretch };
  const i = steps.findIndex((s) => s.width >= wanted);
  const [a, b] = [steps[i - 1], steps[i]];
  const t = (wanted - a.width) / (b.width - a.width);
  return { size, stretch: a.stretch + (b.stretch - a.stretch) * t };
};

/** The same word for tall, normal and very wide screens, as CSS variables. */
export const fitStyle = (word: string, [tall, normal, wide]: [number, number, number]) =>
  (
    [
      ["t", fit(word, tall)],
      ["n", fit(word, normal)],
      ["w", fit(word, wide)],
    ] as const
  )
    .map(([k, f]) => `--fs-${k}:${f.size.toFixed(4)};--wd-${k}:${f.stretch.toFixed(1)}%`)
    .join(";");
