import { LANGUAGES, RESUME_SKILLS } from "../../config/career";
import { TERMS } from "../../config/scouting";
import type { SiteContent } from "../../types";
import type { Dossier } from "./scout";

// "PersonalClientCare (PCC)" -> "PCC"
const short = (company: string) => company.match(/\((.+)\)/)?.[1] ?? company;

/** What the site can show for a skill, collected while it is built. */
export const dossierOf = ({ projects, experience }: SiteContent): Dossier => {
  const roles = Object.fromEntries(
    experience.map((e) => [e.position, short(e.company)]),
  );
  for (const { name, role } of TERMS)
    if (role && !roles[role])
      throw new Error(
        `scouting.ts: "${name}" points to unknown role "${role}"`,
      );
  return {
    tech: projects.map((p) => p.tech ?? []),
    resume: RESUME_SKILLS,
    languages: LANGUAGES,
    roles,
  };
};

/** "Abdoh (Voice Assistant)" -> "Abdoh" */
export const shortName = (project: { name: string }) =>
  project.name.replace(/\s*\(.*\)\s*$/, "");
