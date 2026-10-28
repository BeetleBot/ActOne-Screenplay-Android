import type { Project } from "../../document/project";

export interface CharacterProfile {
  description?: string; role?: string; gender?: string; age?: string; backstory?: string; arc?: string; color?: string;
  relationships?: Array<{ target: string; type: string }>;
  [key: string]: unknown;
}
type ProfileMap = Record<string, CharacterProfile>;
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

function scriptProfiles(project: Project): ProfileMap {
  const setting = project.bundle.settings.characterProfiles;
  if (!isRecord(setting)) return {};
  const fileName = project.bundle.scripts[project.activeScript]?.fileName ?? "";
  const candidate = setting[fileName];
  const profiles = isRecord(candidate) ? candidate : setting;
  return Object.fromEntries(Object.entries(profiles).filter((entry): entry is [string, CharacterProfile] => isRecord(entry[1])));
}

function scriptGenders(project: Project): Record<string, string> {
  const setting = project.bundle.settings.genders;
  if (!isRecord(setting)) return {};
  const fileName = project.bundle.scripts[project.activeScript]?.fileName ?? "";
  const candidate = setting[fileName];
  const genders = isRecord(candidate) ? candidate : setting;
  return Object.fromEntries(Object.entries(genders).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

export function readCharacterProfiles(project: Project): ProfileMap {
  const profiles = scriptProfiles(project);
  const genders = scriptGenders(project);
  for (const [name, gender] of Object.entries(genders)) profiles[name] = { ...profiles[name], gender: profiles[name]?.gender ?? gender };
  return profiles;
}
export function readCharacterProfile(project: Project, name: string): CharacterProfile { return readCharacterProfiles(project)[name] ?? {}; }

/** Update this screenplay's profile while preserving sibling scripts and unknown profile fields. */
export function updateCharacterProfile(project: Project, name: string, profile: CharacterProfile): Project {
  const fileName = project.bundle.scripts[project.activeScript]?.fileName;
  if (!fileName) return project;
  const setting = project.bundle.settings.characterProfiles;
  const keyed = isRecord(setting) && Object.keys(setting).some((key) => project.bundle.scripts.some((script) => script.fileName === key));
  const byScript: Record<string, unknown> = keyed && isRecord(setting) ? { ...setting }
    : Object.fromEntries(project.bundle.scripts.map((script) => [script.fileName, isRecord(setting) ? setting : {}]));
  const current = isRecord(byScript[fileName]) ? byScript[fileName] as ProfileMap : {};
  byScript[fileName] = { ...current, [name]: { ...current[name], ...profile } };
  return { ...project, updatedAt: Date.now(), bundle: { ...project.bundle, settings: { ...project.bundle.settings, characterProfiles: byScript } } };
}
