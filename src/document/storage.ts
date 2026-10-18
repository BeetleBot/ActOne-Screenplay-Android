import { openProject, type Project } from "./project";
import { fileExists, readFileFromPath } from "../platform/files";

export interface RecentProject {
  id: string;
  name: string;
  filePath?: string;
  updatedAt: number;
}

const STORAGE_KEY = "actone_recent_projects_v2";

function loadStoredEntries(): RecentProject[] {
  if (typeof window === "undefined" || !window.localStorage) {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function saveStoredEntries(entries: RecentProject[]): void {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, 30)));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Records or updates a lightweight bookmark for a recently opened project.
 * NOTE: Never saves binary file bytes. The app works directly on the user's disk file.
 */
export function recordRecentProject(project: Project): void {
  if (!project.filePath && !project.id) {
    return;
  }

  const entries = loadStoredEntries();
  const id = project.filePath || project.id;
  const filtered = entries.filter((e) => e.id !== id && e.filePath !== project.filePath);

  const cleanName =
    !project.name || project.name === "Untitled" || /^(msf:)?\d+$/.test(project.name)
      ? "Untitled"
      : project.name;

  const updated: RecentProject = {
    id,
    name: cleanName,
    filePath: project.filePath,
    updatedAt: project.updatedAt || Date.now(),
  };

  saveStoredEntries([updated, ...filtered]);
}

/**
 * Returns the list of recent projects whose files actually exist on the filesystem.
 * If any file was deleted in the file manager, it is automatically filtered out
 * and purged from the recents list so it never appears on the Welcome screen.
 */
export async function recentDrafts(): Promise<RecentProject[]> {
  const entries = loadStoredEntries();
  const validEntries: RecentProject[] = [];

  for (const entry of entries) {
    // If it has a file path, check if the file still exists on disk
    if (entry.filePath) {
      const exists = await fileExists(entry.filePath);
      if (exists) {
        validEntries.push(entry);
      }
    } else {
      // In-memory or temporary drafts without a path
      validEntries.push(entry);
    }
  }

  // If any deleted files were pruned, sync back to storage
  if (validEntries.length !== entries.length) {
    saveStoredEntries(validEntries);
  }

  return validEntries.sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Opens a project directly from disk by reading its current file bytes.
 * If the file is missing from disk, it is pruned from recents and an error is thrown.
 */
export async function loadDraft(idOrPath: string): Promise<Project> {
  const entries = loadStoredEntries();
  const entry = entries.find((e) => e.id === idOrPath || e.filePath === idOrPath);

  const targetPath = entry?.filePath || idOrPath;
  const targetName = entry?.name || "Untitled";

  if (!targetPath) {
    throw new Error("No file path is associated with this project.");
  }

  const bytes = await readFileFromPath(targetPath);
  if (!bytes) {
    // Purge dead entry
    saveStoredEntries(entries.filter((e) => e.id !== idOrPath && e.filePath !== targetPath));
    throw new Error("This file was deleted or moved from its location.");
  }

  const project = openProject(bytes, targetName, targetPath);
  recordRecentProject(project);
  return project;
}

/**
 * Updates recent list metadata without saving file copies.
 */
export async function queueDraftSave(project: Project): Promise<void> {
  recordRecentProject(project);
}
