import type { SiteConfig, SiteContent } from "../types";

export const SITE_CONFIG: SiteConfig = {
  title: "Mohammed Halboup — Fullstack Developer",
  author: "Mohammed Halboup",
  description:
    "Computer Science student at Universität des Saarlandes and a fullstack developer at PersonalClientCare (PCC).",
  lang: "en",
  socialImage: "/og-image.png",
  resume: "/Halboup_Mohammed.pdf",
  navLinks: [
    { text: "Experience", href: "#experience" },
    { text: "Projects", href: "#projects" },
    { text: "Hackathons", href: "#hackathons" },
    { text: "About", href: "#about" },
    { text: "Contact", href: "#contact" },
  ],
  socialLinks: [
    { text: "Github", href: "https://github.com/MohdEssam77" },
    { text: "LinkedIn", href: "https://www.linkedin.com/in/mohammedhalboup-7e10/" },
  ],
};

export const SITE_CONTENT: SiteContent = {
  hero: {
    name: "Mohammed Halboup",
    specialty: "Fullstack Developer",
    summary:
      "Computer science student at Universität des Saarlandes and a fullstack developer at PersonalClientCare (PCC).",
    email: "mohammedhalboub23@gmail.com",
    phone: "+49 176 74522561",
    player: { number: 17, position: "Left wing", club: "SV Saar 05" },
  },
  experience: [
    {
      company: "PersonalClientCare (PCC)",
      position: "Fullstack Developer",
      startDate: " September, 2025",
      endDate: "Present",
      summary: [
        "Developing user-facing UI features and backend automation for application.",
        "Designing and implementing backend APIs and data workflows supporting intelligent automation.",
        "Delivering scalable, production-ready improvements in an agile engineering environment.",
      ],
    },
    {
      company: "Universität des Saarlandes",
      position: "Software Engineering Lab Teaching Assistant",
      startDate: "August, 2026",
      endDate: "November, 2026",
      summary: [
        "Architected and developed Saar la carte, a comprehensive restaurant simulation platform with end-to-end workflows, including environment management, customer interactions, order processing, service delivery, and incident handling.",
        "Mentored students through the complete software engineering lifecycle, providing guidance on system design, implementation, testing strategies, and debugging techniques across multiple project phases.",
        "Designed and implemented comprehensive validation, component, and scenario tests that serve as course assessment criteria, ensuring code quality and proper software engineering practices.",
      ],
    },
    {
      company: "Universität des Saarlandes",
      position: "Software Engineering Lab (Internship / Project-Based Course)",
      startDate: "August, 2025",
      endDate: "October, 2025",
      summary: [
        "Built SaarValley, a full simulation platform modeling farming workflows end-to-end (environment, animals, machines, harvesting, incidents).",
        "Owned the software lifecycle: requirements, system design, implementation and testing",
        "Collaborated in a team of 6-7 setting with structured development practices and validation of simulation behavior.",
      ],
    },
  ],
  projects: [
    {
      name: "Abdoh (Voice Assistant)",
      summary: "Voice-first personal assistant for Windows. Say “Hey Abdoh” to run your own commands, set timers or play music, with offline speech recognition and Claude for everything else.",
      linkPreview: "https://mohdessam77.github.io/abdoh_the_assistant/",
      linkSource: "https://github.com/MohdEssam77/abdoh_the_assistant",
      image: "/abdoh.png",
      tech: ["Python", "JavaScript", "Claude", "Speech recognition", "ONNX Runtime", "MCP", "GitHub Actions"],
    },
    {
      name: "Codoh (Coding Agents App)",
      summary: "Desktop app that puts real coding agents (Claude Code, Codex, Antigravity, OpenCode) on one team: one model plans, another reviews, a third implements, with every step, diff and command shown. Links up with Abdoh when both run.",
      linkPreview: "https://mohdessam77.github.io/abdoh_the_assistant/codoh/",
      linkSource: "https://github.com/MohdEssam77/abdoh_the_assistant",
      image: "/codoh.png",
      tech: ["Python", "JavaScript", "Claude", "LLM agents", "OpenRouter"],
    },
    {
      name: "MetalPulse",
      summary: "Real-time precious metals dashboard with live spot prices, ETF tracking, price alerts, market news, and an AI-powered market analyst chat.",
      linkPreview: "https://metalpulse-production-941e.up.railway.app/",
      linkSource: "https://github.com/MohdEssam77/MetalPulse",
      image: "/metalPulse.gif",
      tech: ["TypeScript", "React", "Node.js", "Supabase", "PostgreSQL", "Gemini", "Tailwind CSS", "Docker"],
    },
    {
      name: "InkedIn",
      summary: "Generate engaging, professional LinkedIn posts in seconds. Customize the tone, style, and personality. ",
      linkPreview: "https://inkedin-gamma.vercel.app/",
      linkSource: "https://github.com/MohdEssam77/Inkedin",
      image: "/inkedin.png",
      tech: ["TypeScript", "React", "Tailwind CSS", "Framer Motion", "Gemini"],
    },
    {
      name: "SwissInsight",
      summary: "Natural language query system for Swiss startup data using SPARQL and semantic search",
      linkPreview: "https://innosuisse-startupticker-dp5myu4aawkhwuopq74ev9.streamlit.app/",
      linkSource: "https://github.com/MohdEssam77/innosuisse-startupticker",
      image: "/swiss.png",
      tech: ["Python", "SPARQL", "Knowledge graphs", "Gemini", "Streamlit", "Web scraping"],
    },
    {
      name: "DreamTransport",
      summary: "Optimizing Neumarkt's bus network through data-driven performance and mathematical modeling.",
      linkSource: "https://github.com/MohdEssam77/DreamTransport",
      image: "/dream_transport.gif",
      tech: ["Python", "Pandas", "SQLite", "Route optimisation", "Jupyter"],
    },
    {
      name: "Klebl AI (Hackathon Winner)",
      summary: "Used YOLOv11 and Gemini API to analyze construction blueprints, reducing analysis time by 90%",
      linkSource: "https://github.com/MohdEssam77/Klebl-AI",
      image: "/klebl_ai.png",
      tech: ["Python", "YOLOv11", "Computer vision", "Gemini"],
    },
    {
      name: "UdS OP (Universal Desktop Assistant)",
      summary: "AI assistant capable of code execution, file operations, browsing, and searches.",
      linkSource: "https://github.com/MohdEssam77/UdS_Operator",
      image: "/uds_operator.png",
      tech: ["Python", "LLM agents", "Browser automation", "Tkinter"],
    },
    {
      name: "VoiceOasis",
      summary: "Hackathon-winning real-time voice enhancement and conversational memory system with speaker recognition, designed under strict latency and privacy constraints.",
      linkSource: "https://github.com/MohdEssam77/Voice_Oasis",
      image: "/voice_oasis.png",
      tech: ["Python", "PyTorch", "SpeechBrain", "Speech recognition", "Azure AI", "OpenAI", "Flask", "WebSockets"],
    },
    {
      name: "Q-Wordle",
      summary: "Wordle is a game similar to Mastermind. The goal is to guess a word in as few attempts as possible. It also supports Quantum Wordle (putting a quantum twist on the game).",
      linkSource: "https://github.com/MohdEssam77/Q-Wordle",
      image: "/qwordle.jpg",
      tech: ["C", "Python", "Make"],
    }
  ],
  hackathons: [
    {
      name: "MITTELSTAND HACKATHON",
      location: "Neumarkt in der Oberpfalz, Germany",
      summary: "Klebl GmbH challenge. Built Klebl AI. Used YOLOv11 and Gemini API to analyze construction blueprints, reducing analysis time by 90%.",
      rank: "Winner (1st Place)",
      images: ["/mittelstand.png", "/mittelstand2.jpeg", "/mittelstand3.jpeg"],
      link: "https://github.com/MohdEssam77/Klebl-AI",
    },
    {
      name: "{Tech: Europe} AI Hackathon",
      location: "Munich, Germany",
      summary: "Built UdS OP (Universal Desktop Assistant). AI assistant capable of code execution, file operations, browsing, and searches.",
      rank: "3rd Place",
      images: ["/munichhack.jpeg"],
      link: "https://github.com/MohdEssam77/UdS_Operator",
    },
    {
      name: "START HACK 2025",
      location: "St. Gallen, Switzerland",
      summary: "Biggest one I've ever attended. Co-developed VoiceOasis, a real-time, privacy-focused voice AI for robotics featuring speaker recognition and conversational memory.",
      rank: "3rd Place",
      images: ["/start_hack1.jpeg", "/start_hack2.jpeg"],
      link: "https://github.com/MohdEssam77/Voice_Oasis",
    },
    {
      name: "SwissHacks",
      location: "Zurich, Switzerland",
      summary: "Built SwissInsight — an AI-driven startup analytics platform that turns Swiss startup data into insights through natural language.",
      rank: "2nd Place",
      images: ["/swisshacks3.gif", "/swisshacks1.jpeg", "/swisshacks2.jpeg"],
      link: "https://github.com/MohdEssam77/innosuisse-startupticker",
      preview: "https://innosuisse-startupticker-dp5myu4aawkhwuopq74ev9.streamlit.app/",
    },

    {
      name: "Servus AI Summer",
      location: "Neumarkt in der Oberpfalz, Germany",
      summary: "DreamTransport: Optimization system for Neumarkt i.d. OPf. to improve bus routes using passenger data, punctuality analysis, and mathematical algorithms.",
      rank: "2nd Place",
      images: ["/dream_transport.gif", "/servus2.jpeg", "/servus1.jpeg"],
      link: "https://github.com/MohdEssam77/DreamTransport",
    },
  ],
  about: {
    description: `
      Full-Stack Engineer (Werkstudent) at PCC and Computer Science student at Saarland University, focused on
      building reliable software systems and shipping production-ready features. Interested in backend automation,
      scalable web products, and practical AI applications. Participate in hackathons whenever possible to stay
      hands-on with cutting-edge technologies and collaborate with diverse teams. Interested in quantum computing
      and its potential applications in optimization and machine learning. Football player too (in Saar 05)😉.
    `,
    image: "/Mo_big_fr.jpeg",
    facts: [
      { when: "2015", what: "First boots. I've played football ever since." },
      { when: "2023", what: "A-Levels in Computer Science, Mathematics and Physics" },
      { when: "Oct 2024", what: "Moved to Germany to study at Saarland University" },
      { when: "2025", what: "Joined PCC as a fullstack developer" },
    ],
  },
};

// #5755ff
