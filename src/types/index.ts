export interface SiteConfig {
  title: string;
  description: string;
  lang: string;
  author: string;
  socialLinks: { text: string; href: string }[];
  socialImage?: string;
  canonicalURL?: string;
  /** The PDF behind every Resume link. */
  resume: string;
  navLinks: { text: string; href: string }[];
}

export interface SiteContent {
  hero: HeroProps;
  experience: ExperienceProps[];
  projects: ProjectProps[];
  hackathons: HackathonProps[];
  about: AboutProps;
}

export interface HeroProps {
  name: string;
  specialty: string;
  summary: string;
  email: string;
  phone?: string;
  /** Printed on the ball. */
  shirtNumber: number;
}

export interface ExperienceProps {
  company: string;
  position: string;
  startDate: string;
  endDate: string;
  summary: string | string[];
  /** The place it gets on the planet. Without one: a clubhouse with a flag. */
  scene?: "office" | "restaurant" | "farm";
}

export interface ProjectProps {
  name: string;
  summary: string;
  image: string;
  /** What it is built with. */
  tech?: string[];
  linkPreview?: string;
  linkSource?: string;
  /** Its machine on the marble run. Without one: a board with the image. */
  scene?: "voice" | "team" | "market" | "post" | "alps" | "town" | "site" | "juggler" | "oasis" | "quantum";
}

export interface HackathonProps {
  name: string;
  location: string;
  summary: string;
  rank?: string;
  images: string[];
  link?: string;
  preview?: string;
}

export interface AboutProps {
  description: string;
  image: string;
}
