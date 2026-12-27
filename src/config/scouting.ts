// The scout desk's dictionary: how job ads (English or German) spell the
// things this site can show evidence for, and a list of common asks it
// can't. Project tags, resume skills and languages are matched by name, so
// a new tag in ./index.ts works here without a line of its own; it only
// needs one when ads write it differently.

export interface Term {
  name: string;
  /** How an ad writes it. Left out: the name itself, in any case. */
  find?: RegExp;
  /** A broad ask: any project with one of these tags is evidence. */
  covers?: string[];
  /** A role that shows it. Exact `position` in ./index.ts. */
  role?: string;
}

const PCC = "Fullstack Developer";
const ASSISTANT = "Software Engineering Lab Teaching Assistant";
const LAB = "Software Engineering Lab (Internship / Project-Based Course)";

export const TERMS: Term[] = [
  // Names that are also ordinary words or letters: mind the case and context.
  {
    name: "C",
    find: /(?<![\w+#.&'’-]|[Ss]eries |[Vv]itamin |[Cc]lass )C(?![\w+#&'’-]|\.\w)/,
  },
  {
    name: "Go",
    find: /\b[Gg]olang\b|(?<![\w-])Go(?=\s*(?:[,;/()|]|or\b|and\b|und\b|oder\b|$|\.(?:\s|$)))/m,
  },
  {
    name: "React",
    find: /\breact(?:\.?js)?\b(?!\s+(?:native|to|quickly|fast|on)\b)/i,
  },
  { name: "Dart", find: /\bDart\b/ },
  { name: "Make", find: /\bMakefiles?\b|\bGNU Make\b/i },
  { name: "Chisel", find: /\bChisel\b/ },
  { name: "Scala", find: /\bScala\b/ },
  { name: "Git", find: /\bgit\b/i },

  // Other spellings.
  { name: "JavaScript", find: /\bjava\s?script\b|(?<![.\w])JS\b|\bES6\b/i },
  { name: "TypeScript", find: /\btype\s?script\b/i },
  { name: "Node.js", find: /\bnode\.?\s?js\b|\bNode\b/ },
  { name: "Tailwind CSS", find: /\btailwind/i },
  { name: "PostgreSQL", find: /\bpostgres/i },
  { name: "Claude", find: /\bclaude\b|\banthropic\b/i },
  { name: "OpenAI", find: /\bopen\s?ai\b|\bGPT\b|\bchatgpt\b/i },
  { name: "Azure AI", find: /\bazure\b/i },
  { name: "YOLOv11", find: /\byolo/i },
  { name: "MCP", find: /\bMCP\b|model context protocol/i },
  { name: "GitHub Actions", find: /\bgithub actions\b/i },
  { name: "HTML", find: /\bhtml5?\b/i },
  { name: "CSS", find: /(?<!tailwind )\bcss3?\b/i },
  { name: "RISC-V", find: /\brisc-?\s?v\b|\bassembl(?:y|er)\b/i },
  {
    name: "Knowledge graphs",
    find: /knowledge[- ]?graph|wissensgraph|ontolog|semantic web|\brdf\b/i,
  },
  {
    name: "Computer vision",
    find: /computer[- ]?vision|image (?:recognition|processing|analysis)|object detection|bildverarbeitung|bilderkennung/i,
  },
  {
    name: "Speech recognition",
    find: /speech|voice (?:ai|assistant|recognition|interface)|sprach(?:erkennung|verarbeitung|assisten)/i,
  },
  {
    name: "LLM agents",
    find: /\b(?:ai|llm|autonomous|coding|ki)[- ]agent|\bagentic\b|multi-agent/i,
  },
  {
    name: "Browser automation",
    find: /(?:browser|web)[- ]automation|playwright|puppeteer|selenium/i,
  },
  { name: "Web scraping", find: /\bscrap(?:ing|er)|\bcrawl(?:ing|er)/i },
  {
    name: "Route optimisation",
    find: /(?:route|routing|mathematical|combinatorial) optimi[sz]|operations research|mathematische optimierung|routenoptimierung/i,
  },

  // Broad asks.
  {
    name: "AI & LLMs",
    find: /\bLLMs?\b|\b(?:gen(?:erative)?[ -]?)?AI\b|artificial intelligence|\bKI\b|künstliche/,
    covers: ["LLM agents", "Claude", "OpenAI", "Gemini"],
  },
  {
    name: "Machine learning",
    find: /machine[- ]learning|deep[- ]learning|\bML\b|maschinelle\w* lernen|neural/i,
    covers: ["PyTorch", "YOLOv11", "SpeechBrain"],
  },
  {
    name: "Data analysis",
    find: /data (?:analy|science|scientist|engineer|pipeline)|datenanalyse|datenverarbeitung/i,
    covers: ["Pandas", "Jupyter", "SPARQL"],
  },
  {
    name: "Databases",
    find: /\bdatabases?\b|datenbank/i,
    covers: ["PostgreSQL", "SQLite"],
  },
  { name: "SQL", covers: ["PostgreSQL", "SQLite"] },
  {
    name: "Front end",
    find: /\bfront[- ]?end|\bUI (?:development|engineer|components?)|web development|webentwicklung/i,
    covers: ["React"],
    role: PCC,
  },
  {
    name: "Back end",
    find: /\bback[- ]?end|server-side/i,
    covers: ["Node.js", "Flask"],
    role: PCC,
  },
  {
    name: "Full stack",
    find: /\bfull[- ]?stack/i,
    covers: ["Node.js"],
    role: PCC,
  },
  {
    name: "APIs",
    find: /\bREST(?:ful)?\b|\bAPIs?\b|schnittstelle/,
    covers: ["Flask", "Node.js"],
    role: PCC,
  },
  {
    name: "CI/CD",
    find: /\bCI\s?\/\s?CD\b|continuous (?:integration|delivery|deployment)/i,
    covers: ["GitHub Actions"],
  },
  {
    name: "Mobile apps",
    find: /\bmobile (?:app|dev)|\bapp-entwicklung/i,
    covers: ["Flutter"],
  },
  { name: "Agile", find: /\bagile?\b|\bscrum\b|\bkanban\b/i, role: PCC },
  {
    name: "Working student",
    find: /working student|werkstudent|student assistant/i,
    role: PCC,
  },
  {
    name: "Testing",
    find: /\b(?:unit|integration|component|automated|software)[- ]?test|\btesting\b|\btestautomatisierung/i,
    role: ASSISTANT,
  },
  {
    name: "Mentoring",
    find: /\bmentor|\bteaching\b|\btutor/i,
    role: ASSISTANT,
  },
  {
    name: "System design",
    find: /system design|software (?:architecture|design)|softwarearchitektur/i,
    role: ASSISTANT,
  },
  {
    name: "Teamwork",
    find: /team[- ]?work|team[- ]?player|teamfähig|collaborat/i,
    role: LAB,
  },

  // Spoken languages.
  { name: "German", find: /\bgerman\b|\bdeutsch(?!land)/i },
  { name: "English", find: /\benglis(?:h|ch)/i },
  { name: "Arabic", find: /\barab(?:ic|isch)/i },
];

// Often asked for, but no project or role here shows them. The scout desk
// says so instead of skipping them.
export const ELSEWHERE: Term[] = [
  { name: "Java", find: /\bjava\b(?!\s?script)/i },
  { name: "Kotlin" },
  { name: "C++", find: /\bC\+\+/i },
  { name: "C#", find: /\bC#|\.NET\b/i },
  { name: "Rust", find: /\bRust\b/ },
  { name: "PHP" },
  { name: "Ruby", find: /\bRuby\b/ },
  { name: "Swift", find: /\bSwift\b/ },
  { name: "Angular" },
  { name: "Vue", find: /\bvue(?:\.?js)?\b/i },
  { name: "Svelte" },
  { name: "Next.js", find: /\bnext\.?js\b/i },
  { name: "React Native" },
  { name: "Spring", find: /\bspring[- ]?boot\b|\bSpring\b(?! 20)/ },
  { name: "Django" },
  { name: "Kubernetes", find: /\bkubernetes\b|\bk8s\b/i },
  { name: "AWS", find: /\bAWS\b|amazon web services/i },
  { name: "Google Cloud", find: /\bGCP\b|\bgoogle cloud\b/i },
  { name: "Terraform" },
  { name: "Kafka" },
  { name: "MongoDB" },
  { name: "Redis" },
  { name: "GraphQL" },
  { name: "TensorFlow" },
  { name: "Spark", find: /\b(?:apache |py)spark\b/i },
  { name: "Linux" },
  { name: "SAP", find: /\bSAP\b/ },
  { name: "Power BI" },
  { name: "French", find: /\bfrench\b|\bfranzösisch/i },
];
