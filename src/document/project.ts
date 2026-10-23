import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import {
  packActoneBundle,
  unpackActoneBundle,
  type ActoneBundle,
} from "./desktopBundle";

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

function archiveEntries(bytes: Uint8Array): Record<string, Uint8Array> {
  if (bytes.byteLength > 50 * 1024 * 1024) {
    throw new Error("This project is too large for the mobile editor (50 MB limit).");
  }

  const matchesMagic = (offset: number) => {
    return strFromU8(bytes.slice(offset, offset + 4)) === "ACT1";
  };

  const zipData = matchesMagic(0)
    ? bytes.slice(4)
    : matchesMagic(bytes.length - 4)
      ? bytes.slice(0, -4)
      : bytes;

  let totalSize = 0;
  return unzipSync(zipData, {
    filter: (file) => {
      totalSize += file.originalSize;
      if (totalSize > 100 * 1024 * 1024) {
        throw new Error("Project contents exceed the 100 MB limit.");
      }
      return true;
    },
  });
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

export function openProject(bytes: Uint8Array, fileName: string, filePath?: string): Project {
  const entries = archiveEntries(bytes);
  const manifestBytes = entries["project.json"] ?? entries["fountain.json"];

  if (manifestBytes) {
    const manifest: unknown = JSON.parse(strFromU8(manifestBytes));
    const isValidManifest =
      Array.isArray(manifest) &&
      manifest.every(
        (item) =>
          item &&
          typeof item.name === "string" &&
          typeof item.file === "string" &&
          (entries[item.file] || entries[`files/${item.file}`])
      );

    if (!isValidManifest) {
      throw new Error("This .actone file has an invalid project manifest or missing script.");
    }
  } else if (!Object.keys(entries).some((entryName) => entryName.endsWith(".fountain"))) {
    throw new Error("This archive does not contain a screenplay.");
  }

  const cleanFileName = fileName.replace(/\.(actone|zip)$/i, "").trim();
  const bundle = unpackActoneBundle(bytes, cleanFileName || "Untitled");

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
    entries,
    activeScript: Math.max(0, activeScript),
  };
}

export function projectBytes(project: Project): Uint8Array {
  // Keep attachments, unknown entries, settings, and non-edited scripts from desktop projects
  const originalSettings = project.entries["settings.json"]
    ? (JSON.parse(strFromU8(project.entries["settings.json"])) as Record<string, unknown>)
    : {};

  const packed = packActoneBundle(project.bundle.scripts, {
    ...originalSettings,
    ...project.bundle.settings,
  });

  const merged = {
    ...project.entries,
    ...unzipSync(packed.slice(4)),
  };

  const zipped = zipSync(merged);
  const result = new Uint8Array(4 + zipped.length);

  result.set(strToU8("ACT1"));
  result.set(zipped, 4);

  return result;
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

export function addScriptToProject(
  project: Project,
  scriptName: string,
  type: "fountain" | "markdown" = "fountain"
): Project {
  const cleanName =
    scriptName.trim().replace(/\.(fountain|md|markdown)$/i, "") ||
    `Script ${project.bundle.scripts.length + 1}`;
  const ext = type === "markdown" ? "md" : "fountain";
  const baseName = safeFileName(cleanName, ext).slice(0, -(ext.length + 1));
  let uniqueName = baseName;
  let suffix = 2;
  while (project.bundle.scripts.some((script) => script.fileName.toLowerCase() === `files/${uniqueName}.${ext}`.toLowerCase())) uniqueName = `${baseName} ${suffix++}`;
  const fileName = `files/${uniqueName}.${ext}`;

  const newScript = {
    name: uniqueName,
    fileName,
    type,
    content: "",
    savedContent: "",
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


import { writeToPath } from "../platform/files";
import { recordRecentProject } from "./storage";

export async function saveProjectToFile(project: Project): Promise<void> {
  if (!project.filePath) {
    throw new Error("Choose a .actone save location before saving this project.");
  }
  if (!await writeToPath(project.filePath, projectBytes(project))) {
    throw new Error("The file could not be saved. Your changes are still unsaved.");
  }
  recordRecentProject(project);
}

