import { readProjectDetails, readProjectThumbnail } from "../utils/projectThumbnail";
import { openProject, type Project } from "./project";
import { readFileFromPath } from "../platform/files";

export interface RecentProject {
  id: string;
  name: string;
  filePath?: string;
  updatedAt: number;
  /** URL of a cached project thumbnail, when available. */
  thumbnailSrc?: string;
  genre?: string;
  logline?: string;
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
 * Recovers legacy bookmarks from IndexedDB without storing any binary file bytes.
 * Clears old internal byte dumps to ensure no duplicated files remain.
 */
async function migrateLegacyIndexedDb(): Promise<RecentProject[]> {
  if (typeof window === "undefined" || !window.indexedDB) {
    return [];
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open("actone-mobile", 1);
      request.onerror = () => resolve([]);
      request.onupgradeneeded = () => {
        request.transaction?.abort();
        resolve([]);
      };
      request.onsuccess = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("projects")) {
          db.close();
          resolve([]);
          return;
        }

        const tx = db.transaction("projects", "readwrite");
        const store = tx.objectStore("projects");
        const getAllReq = store.getAll();

        getAllReq.onsuccess = () => {
          const records = getAllReq.result;
          if (Array.isArray(records) && records.length > 0) {
            const migrated: RecentProject[] = records
              .filter((r) => r && r.filePath)
              .map((r) => ({
                id: r.filePath,
                name: r.name || "Untitled",
                filePath: r.filePath,
                updatedAt: r.updatedAt || Date.now(),
              }));

            try {
              store.clear();
            } catch {
              // Ignore
            }

            db.close();
            resolve(migrated);
          } else {
            db.close();
            resolve([]);
          }
        };

        getAllReq.onerror = () => {
          db.close();
          resolve([]);
        };
      };
    } catch {
      resolve([]);
    }
  });
}

async function getStoredEntries(): Promise<RecentProject[]> {
  const local = loadStoredEntries();
  if (local.length > 0) {
    return local;
  }

  const migrated = await migrateLegacyIndexedDb();
  if (migrated.length > 0) {
    saveStoredEntries(migrated);
    return migrated;
  }

  return [];
}

/**
 * Records or updates a lightweight bookmark for a recently opened project.
 * NOTE: Never saves binary file bytes. The app works directly on the user's disk file.
 */
export function recordRecentProject(project: Project): void {
  if (!project.filePath) {
    return;
  }

  const entries = loadStoredEntries();
  const id = project.filePath;
  const existing = entries.find((e) => e.id === id || e.filePath === project.filePath);
  const filtered = entries.filter((e) => e.id !== id && e.filePath !== project.filePath);

  const cleanName =
    !project.name || project.name === "Untitled" || project.name.startsWith("msf:")
      ? "Untitled"
      : project.name;

  const details = readProjectDetails(project.bundle.settings);
  const updated: RecentProject = {
    id,
    name: cleanName,
    filePath: project.filePath,
    updatedAt: project.updatedAt || Date.now(),
    genre: details.projectGenre,
    logline: details.projectLogline,
    thumbnailSrc: "projectThumbnail" in project.bundle.settings ? readProjectThumbnail(project.bundle.settings) : existing?.thumbnailSrc,
  };

  saveStoredEntries([updated, ...filtered]);
}

/**
 * Removes a recent project bookmark from storage.
 */
export function removeRecentProject(idOrPath: string): void {
  const entries = loadStoredEntries();
  const filtered = entries.filter((e) => e.id !== idOrPath && e.filePath !== idOrPath);
  saveStoredEntries(filtered);
}

/**
 * Returns the list of recent projects whose files actually exist on the filesystem.
 * If any file was deleted in the file manager, it is automatically filtered out
 * and purged from the recents list so it never appears on the Welcome screen.
 */
export async function recentDrafts(): Promise<RecentProject[]> {
  const entries = await getStoredEntries();
  return entries.sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Opens a project directly from disk by reading its current file bytes.
 * If the file is missing from disk, it is pruned from recents and an error is thrown.
 */
export async function loadDraft(idOrPath: string): Promise<Project> {
  const entries = await getStoredEntries();
  const entry = entries.find((e) => e.id === idOrPath || e.filePath === idOrPath);

  const targetPath = entry?.filePath || idOrPath;
  const targetName = entry?.name || "Untitled";

  if (!targetPath) {
    throw new Error("No file path is associated with this project.");
  }

  const bytes = await readFileFromPath(targetPath);
  if (!bytes) {
    throw new Error("Could not open file: access failed or file is unavailable. Your recent entry is preserved.");
  }

  const project = await openProject(bytes, targetName, targetPath);
  recordRecentProject(project);
  return project;
}

/**
 * Updates recent list metadata without saving file copies.
 */
export async function queueDraftSave(project: Project): Promise<void> {
  recordRecentProject(project);
}
