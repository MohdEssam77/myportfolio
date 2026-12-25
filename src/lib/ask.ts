import { listed, scout, type Dossier } from "./squad/scout";

// The VAR's plain English: finds what a question is about and answers from
// the site's own content. No model and no network, so it can't make things
// up; what it doesn't know, it says.

export interface Notes {
  dossier: Dossier;
  projects: string[];
  about: string[];
  education: string[];
  languages: string;
  home: string;
  email: string;
  phone?: string;
  club: string;
}

export interface Answer {
  lines: string[];
  /** A VAR command that is the answer. */
  show?: string;
  /** VAR commands worth running next, offered as buttons. */
  next: string[];
}

type Topic = { about: RegExp; answer: (notes: Notes) => Answer };

const TOPICS: Topic[] = [
  {
    about: /\b(?:cv|r[eé]sum[eé]|lebenslauf)\b/i,
    answer: () => ({ lines: ["The resume is one PDF."], next: ["cv"] }),
  },
  {
    about:
      /\b(?:available|availability|start date|notice period|salary|gehalt|relocat|remote|visa|verfügbar)\b/i,
    answer: ({ email }) => ({
      lines: [`That isn't on the site, so ask directly: ${email}`],
      next: ["contact"],
    }),
  },
  {
    about:
      /\b(?:contact|e-?mail|phone|call|reach|hire|hiring|interview|kontakt|erreichen|einstellen)\b/i,
    answer: ({ email, phone }) => ({
      lines: [email, ...(phone ? [phone] : [])],
      next: ["contact"],
    }),
  },
  {
    about: /\b(?:speak|spoken|sprichst|sprachen|languages do you)\b/i,
    answer: ({ languages }) => ({ lines: [languages], next: [] }),
  },
  {
    about:
      /\b(?:stud(?:y|ies|ied|ying|ent)|universit|degree|school|education|studium|studierst)/i,
    answer: ({ education }) => ({ lines: education, next: ["career"] }),
  },
  {
    about: /\bhackathons?\b|\b(?:won|win|award|prize|trophy|trophies)\b/i,
    answer: () => ({
      lines: [],
      show: "ls hackathons",
      next: ["goto hackathons"],
    }),
  },
  {
    about: /\b(?:football|soccer|club|position|fußball)\b/i,
    answer: ({ club }) => ({ lines: [club], next: ["compare you"] }),
  },
  {
    about:
      /\b(?:job|work(?:ed|ing)?|experience|role|company|erfahrung|arbeit)/i,
    answer: () => ({
      lines: [],
      show: "ls experience",
      next: ["goto experience"],
    }),
  },
  {
    about: /\b(?:live|based|located|location|where|wohnst|wo)\b/i,
    answer: ({ home }) => ({ lines: [home], next: [] }),
  },
  {
    about: /\b(?:projects?|built|build|made|portfolio|projekte?)\b/i,
    answer: () => ({
      lines: [],
      show: "ls projects",
      next: ["goto projects"],
    }),
  },
  {
    about: /\b(?:who|about|yourself|name|wer)\b/i,
    answer: ({ about }) => ({ lines: about, next: ["career"] }),
  },
  {
    about: /^\s*(?:hi|hey|hello|hallo|moin|servus|salam)\b/i,
    answer: () => ({
      lines: [
        "Hello! Ask about projects, skills, studies or how to get in touch.",
      ],
      next: ["catalogue"],
    }),
  },
];

/** Can this be answered? Null if the question is about nothing on the site. */
export const ask = (question: string, notes: Notes): Answer | null => {
  // "Do you know React?", "Python projects": skills first, with evidence.
  const { asks, missing } = scout(question, notes.dossier);
  if (asks.length || missing.length) {
    const lines = asks.map(({ name, players, note }) => {
      const built = players.length
        ? `built into ${listed(players.map((i) => notes.projects[i]))}`
        : "";
      const proof =
        note === "resume"
          ? "on the resume"
          : note === "native"
            ? "native speaker"
            : note;
      return `${name}: ${[built, proof].filter(Boolean).join("; ")}`;
    });
    missing.forEach((name) =>
      lines.push(`${name}: nothing on this site shows it yet.`),
    );
    return {
      lines,
      next: asks.some((a) => a.players.length)
        ? [`scout ${asks.map((a) => a.name).join(", ")}`]
        : ["contact"],
    };
  }
  const topic = TOPICS.find(({ about }) => about.test(question));
  return topic ? topic.answer(notes) : null;
};
