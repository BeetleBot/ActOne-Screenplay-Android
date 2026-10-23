import { safeFileName, type Project } from "./project";

export type DocumentAction =
  | { type: "rename"; index: number; name: string }
  | { type: "duplicate"; index: number; name: string }
  | { type: "delete"; index: number }
  | { type: "move"; index: number; to: number };

/** Update documents and their filename-keyed desktop metadata as one transaction. */
export function manageDocument(project: Project, action: DocumentAction): Project {
  const scripts = [...project.bundle.scripts];
  const source = scripts[action.index];
  if (!source) throw new Error("This document no longer exists.");
  const active = scripts[project.activeScript];
  let activeScript = project.activeScript;
  let cursor = project.cursor;
  const settings = structuredClone(project.bundle.settings);
  const entries = { ...project.entries };
  // Older bundles store these values once for all scripts. Normalize before copying/removing.
  for (const key of ["notepad", "todos", "parking", "genders"]) {
    const value: unknown = settings[key];
    if (value === undefined) continue;
    const keyed = value && typeof value === "object" && !Array.isArray(value) &&
      scripts.some((script) => Object.hasOwn(value, script.fileName));
    if (!keyed) settings[key] = Object.fromEntries(scripts.map((script) => [script.fileName, structuredClone(value)]));
  }
  if (action.type === "move") {
    const to = Math.max(0, Math.min(scripts.length - 1, action.to));
    scripts.splice(action.index, 1);
    scripts.splice(to, 0, source);
    activeScript = scripts.indexOf(active);
  } else if (action.type === "delete") {
    scripts.splice(action.index, 1);
    activeScript = active === source
      ? Math.max(0, scripts.findIndex((script) => script.type !== "markdown"))
      : scripts.indexOf(active);
    if (active === source) cursor = 0;
    delete entries[source.fileName];
  } else {
    const name = action.name.trim().replace(/\.(fountain|md|markdown)$/i, "").trim();
    if (!name) throw new Error("Enter a document name.");
    const fileName = `files/${safeFileName(name, source.type === "markdown" ? "md" : "fountain")}`;
    if (scripts.some((script, index) => script.fileName.toLowerCase() === fileName.toLowerCase() &&
      (action.type === "duplicate" || index !== action.index))) throw new Error("A document with this name already exists.");
    const document = { ...source, name, fileName };
    if (action.type === "duplicate") {
      scripts.splice(action.index + 1, 0, document);
      // Keep the current editor open; duplicating prose must not activate its unsupported editor.
      activeScript = scripts.indexOf(active);
    } else {
      scripts[action.index] = document;
      delete entries[source.fileName];
    }
    for (const value of Object.values(settings)) {
      if (value && typeof value === "object" && !Array.isArray(value) && Object.hasOwn(value, source.fileName)) {
        value[fileName] = structuredClone(value[source.fileName]);
        if (action.type === "rename" && fileName !== source.fileName) delete value[source.fileName];
      }
    }
  }
  if (action.type === "delete") {
    for (const value of Object.values(settings)) {
      if (value && typeof value === "object" && !Array.isArray(value)) delete value[source.fileName];
    }
  }
  // Prevent the original settings archive from restoring removed metadata on serialization.
  delete entries["settings.json"];
  return { ...project, entries, activeScript: Math.max(0, activeScript), cursor, updatedAt: Date.now(),
    bundle: { ...project.bundle, scripts, settings } };
}
