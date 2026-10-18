import { openProject, projectBytes, type Project } from "./project";

interface StoredProject {
  id: string;
  name: string;
  filePath?: string;
  bytes: Uint8Array;
  updatedAt: number;
  activeScript: number;
  cursor: number;
}

export interface RecentProject {
  id: string;
  name: string;
  updatedAt: number;
}

const DB_NAME = "actone-mobile";
const DB_VERSION = 1;
const STORE_NAME = "projects";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };

    request.onerror = () => {
      reject(request.error);
    };

    request.onsuccess = () => {
      resolve(request.result);
    };
  });
}

async function runTransaction<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const request = action(tx.objectStore(STORE_NAME));

    tx.oncomplete = () => {
      db.close();
      resolve(request.result);
    };

    tx.onerror = () => {
      db.close();
      reject(tx.error ?? request.error);
    };

    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("Draft storage transaction was aborted."));
    };
  });
}

export async function saveDraft(project: Project): Promise<void> {
  const stored: StoredProject = {
    id: project.id,
    name: project.name,
    filePath: project.filePath,
    bytes: projectBytes(project),
    updatedAt: project.updatedAt,
    activeScript: project.activeScript,
    cursor: project.cursor,
  };

  await runTransaction("readwrite", (store) => store.put(stored));
}

export async function recentDrafts(): Promise<RecentProject[]> {
  const records = await runTransaction<StoredProject[]>("readonly", (store) =>
    store.getAll()
  );

  return records
    .map(({ id, name, updatedAt, bytes, filePath }) => {
      let cleanName = name;
      if (!cleanName || cleanName === "Untitled" || /^(msf:)?\d+$/.test(cleanName)) {
        try {
          const project = openProject(bytes, cleanName, filePath);
          cleanName = project.name;
        } catch {
          cleanName = "Untitled";
        }
      }
      return { id, name: cleanName, updatedAt };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function loadDraft(id: string): Promise<Project> {
  const stored = await runTransaction<StoredProject | undefined>(
    "readonly",
    (store) => store.get(id)
  );

  if (!stored) {
    throw new Error("That local draft is no longer available.");
  }

  const project = openProject(stored.bytes, stored.name, stored.filePath);
  const effectiveName =
    !stored.name || stored.name === "Untitled" || /^(msf:)?\d+$/.test(stored.name)
      ? project.name
      : stored.name;

  return {
    ...project,
    id: stored.id,
    name: effectiveName,
    updatedAt: stored.updatedAt,
    activeScript:
      project.bundle.scripts[stored.activeScript]?.type !== "markdown"
        ? stored.activeScript
        : project.activeScript,
    cursor: stored.cursor,
  };
}

// A single-file write queue ensures sequential draft commits without race conditions
let writeQueue: Promise<void> = Promise.resolve();

export function queueDraftSave(project: Project): Promise<void> {
  const pending = writeQueue
    .catch(() => undefined)
    .then(() => saveDraft(project));

  writeQueue = pending;
  return pending;
}
