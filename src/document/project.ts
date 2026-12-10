import {
  packActoneBundle,
  saveActoneBundle,
  unpackActoneBundle,
  type ActoneBundle,
  type DocumentType,
} from "./desktopBundle";
import { writeToPath } from "../platform/files";
import { recordRecentProject } from "./storage";

export interface Project {
  id: string;
  name: string;
  filePath?: string;
  bundle: ActoneBundle;
  entries: Record<string, Uint8Array>;
  activeScript: number;
  cursor: number;
  updatedAt: number;
}

export function newProject(name = "Untitled", filePath?: string, empty = false): Project {
  return {
    id: crypto.randomUUID(),
    name,
    filePath,
    activeScript: 0,
    cursor: 0,
    updatedAt: Date.now(),
    entries: {},
    bundle: {
      scripts: empty ? [] : [
        {
          name: "Screenplay",
          fileName: "files/Screenplay.fountain",
          type: "fountain",
          content: "",
          savedContent: "",
        },
      ],
      settings: {},
    },
  };
}

export function extractFountainTitle(text: string): string | null {
  const match = text.match(/^(?:Title|TITLE):\s*([^\r\n]+)/m);
  if (match && match[1]) {
    const raw = match[1].trim();
    const cleaned = raw.replace(/^[*_~"']+|[*_~"']+$/g, "").trim();
    if (cleaned) {
      return cleaned;
    }
  }
  return null;
}

export async function openProject(bytes: Uint8Array, fileName: string, filePath?: string): Promise<Project> {
  const cleanFileName = fileName.replace(/\.(actone|zip)$/i, "").trim();
  const bundle = await unpackActoneBundle(bytes, cleanFileName || "Untitled");

  const activeScript = 0;

  bundle.scripts = bundle.scripts.map((script) => ({
    ...script,
    content: script.content.replace(/\r\n/g, "\n"),
  }));

  let resolvedName = cleanFileName;
  const isInternalUriId =
    !resolvedName ||
    resolvedName === "Untitled" ||
    resolvedName.startsWith("msf:") ||
    (/^\d+$/.test(resolvedName) && !fileName.includes("."));

  if (isInternalUriId) {
    const activeContent = bundle.scripts[activeScript]?.content || "";
    const fountainTitle = extractFountainTitle(activeContent);
    const activeScriptName = bundle.scripts[activeScript]?.name;

    if (fountainTitle) {
      resolvedName = fountainTitle;
    } else if (
      activeScriptName &&
      activeScriptName !== "Screenplay" &&
      !activeScriptName.startsWith("msf:")
    ) {
      resolvedName = activeScriptName;
    } else {
      resolvedName = "Untitled";
    }
  }

  return {
    ...newProject(resolvedName, filePath),
    bundle,
    entries: {},
    activeScript: Math.max(0, activeScript),
  };
}

export async function projectBytes(project: Project): Promise<Uint8Array> {
  return packActoneBundle(project.bundle.scripts, project.bundle.settings);
}

export function updateProjectText(
  project: Project,
  content: string,
  cursor: number
): Project {
  return {
    ...project,
    cursor,
    updatedAt: Date.now(),
    bundle: {
      ...project.bundle,
      scripts: project.bundle.scripts.map((script, index) =>
        index === project.activeScript ? { ...script, content } : script
      ),
    },
  };
}

export function documentExtension(type?: DocumentType): string {
  return type === "canvas" ? "excalidraw" : type === "markdown" ? "md" : "fountain";
}

export function addScriptToProject(
  project: Project,
  scriptName: string,
  type: DocumentType = "fountain"
): Project {
  const cleanName =
    scriptName.trim().replace(/\.(fountain|md|markdown|excalidraw)$/i, "") ||
    `Script ${project.bundle.scripts.length + 1}`;
  const ext = documentExtension(type);
  const baseName = safeFileName(cleanName, ext).slice(0, -(ext.length + 1));
  let uniqueName = baseName;
  let suffix = 2;
  while (project.bundle.scripts.some((script) => script.fileName.toLowerCase() === `files/${uniqueName}.${ext}`.toLowerCase())) uniqueName = `${baseName} ${suffix++}`;
  const fileName = `files/${uniqueName}.${ext}`;

  const content = type === "canvas"
    ? JSON.stringify({ type: "excalidraw", version: 2, source: "ActOne", elements: [], appState: {}, files: {} })
    : "";
  const newScript = {
    name: uniqueName,
    fileName,
    type,
    content,
    savedContent: content,
  };

  const updatedScripts = [...project.bundle.scripts, newScript];
  const newIndex = updatedScripts.length - 1;

  return {
    ...project,
    activeScript: newIndex,
    cursor: 0,
    updatedAt: Date.now(),
    bundle: {
      ...project.bundle,
      scripts: updatedScripts,
    },
  };
}

export function safeFileName(name: string, extension: string): string {
  const clean = Array.from(name, (char) =>
    char.charCodeAt(0) < 32 ? "_" : char
  ).join("");

  const sanitized = clean
    .replace(/[<>:"/\\|?*]/g, "_")
    .replace(/[. ]+$/g, "")
    .slice(0, 100);

  return `${sanitized || "Untitled"}.${extension}`;
}

export async function saveProjectToFile(project: Project): Promise<void> {
  if (!project.filePath) {
    throw new Error("Choose a .actone save location before saving this project.");
  }
  if (!project.filePath.startsWith("content://") && !project.filePath.startsWith("browser-handle:")) {
    await saveActoneBundle(project.filePath, project.bundle.scripts, project.bundle.settings);
  } else if (!await writeToPath(project.filePath, await projectBytes(project))) {
    throw new Error("The file could not be saved. Your changes are still unsaved.");
  }
  recordRecentProject(project);
}
