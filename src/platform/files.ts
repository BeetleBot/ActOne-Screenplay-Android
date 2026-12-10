import { usesAndroidDocuments, pickAndroidDocument } from "./documentPicker";

export const isNative = () =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export interface PickedFile {
  name: string;
  bytes: Uint8Array;
  path?: string;
}

// Cache for web File System Access API handles during browser sessions
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fileHandles = new Map<string, any>();

export async function getDisplayName(pathOrUri: string): Promise<string | null> {
  if (isNative()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const resolved = await invoke<string | null>("resolve_display_name", {
        uri: pathOrUri,
      });
      if (resolved && resolved.trim()) {
        return resolved.trim();
      }
    } catch {
      // Fall through to return null
    }
  }
  return null;
}

export async function resolveFilePath(pathOrUri: string): Promise<string | null> {
  if (isNative()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const resolved = await invoke<string | null>("resolve_file_path", {
        uri: pathOrUri,
      });
      if (resolved && resolved.trim()) {
        return resolved.trim();
      }
    } catch {
      // Fall through to return null
    }
  }
  return null;
}

export async function checkStoragePermission(): Promise<boolean> {
  if (isNative()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      return await invoke<boolean>("check_storage_permission");
    } catch {
      return false;
    }
  }
  return true;
}

export async function requestStoragePermission(): Promise<void> {
  if (isNative()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("request_storage_permission");
    } catch (error) {
      throw new Error(`Could not request storage access: ${String(error)}`);
    }
  }
}

export async function fileExists(path: string): Promise<boolean | null> {
  if (!path) return false;
  if (isNative()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      return await invoke<boolean>("check_file_exists", { path });
    } catch {
      try {
        const { exists } = await import("@tauri-apps/plugin-fs");
        // A failed native check followed by false is still ambiguous.
        return await exists(path) ? true : null;
      } catch {
        return null;
      }
    }
  }

  if (path.startsWith("browser-handle:")) {
    return fileHandles.has(path);
  }

  return false;
}

export async function readFileFromPath(path: string): Promise<Uint8Array | null> {
  if (!path) return null;
  if (isNative()) {
    try {
      const { readFile } = await import("@tauri-apps/plugin-fs");
      return await readFile(path);
    } catch {
      return null;
    }
  }

  if (path.startsWith("browser-handle:")) {
    const handle = fileHandles.get(path);
    if (handle) {
      try {
        const file = await handle.getFile();
        return new Uint8Array(await file.arrayBuffer());
      } catch {
        return null;
      }
    }
  }

  return null;
}

export async function pickSaveLocation(suggestedName: string): Promise<string | null> {
  const defaultName = suggestedName.endsWith(".actone")
    ? suggestedName
    : `${suggestedName}.actone`;

  if (usesAndroidDocuments()) {
    return pickAndroidDocument(defaultName, "application/octet-stream");
  }

  if (isNative()) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const rawPath = await save({
      defaultPath: defaultName,
      filters: [{ name: "ActOne project", extensions: ["actone"] }],
    });

    if (!rawPath) {
      return null;
    }

    const resolvedPath = usesAndroidDocuments() ? rawPath : (await resolveFilePath(rawPath)) || rawPath;
    return resolvedPath;
  }

  // Web File System Access API (Chromium / Chrome Android)
  if (typeof window !== "undefined" && "showSaveFilePicker" in window) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const handle = await (window as any).showSaveFilePicker({
        suggestedName: defaultName,
        types: [
          {
            description: "ActOne project",
            accept: { "application/octet-stream": [".actone"] },
          },
        ],
      });

      const id = `browser-handle:${Date.now()}:${handle.name}`;
      fileHandles.set(id, handle);
      return id;
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        return null;
      }
    }
  }

  // Fallback for browsers or tests without File System Access API
  const promptFn =
    typeof window !== "undefined" && typeof window.prompt === "function"
      ? window.prompt.bind(window)
      : null;

  if (!promptFn) {
    return `browser-download:${defaultName}`;
  }

  const entered = promptFn(
    "Enter file name for new project:",
    defaultName.replace(/\.actone$/i, "")
  );

  if (!entered || !entered.trim()) {
    return null;
  }

  const safeName = `${entered.trim().replace(/\.actone$/i, "")}.actone`;
  return `browser-download:${safeName}`;
}

export async function writeToPath(path: string, bytes: Uint8Array): Promise<boolean> {
  if (isNative()) {
    const { writeFile } = await import("@tauri-apps/plugin-fs");
    await writeFile(path, bytes);
    return true;
  }

  if (path.startsWith("browser-handle:")) {
    const handle = fileHandles.get(path);
    if (handle) {
      const writable = await handle.createWritable();
      await writable.write(bytes);
      await writable.close();
      return true;
    }
  }

  if (path.startsWith("browser-download:")) {
    const name = path.replace(/^browser-download:/, "");
    return writeDocument(name, bytes, "application/octet-stream");
  }

  return false;
}

export async function pickProject(): Promise<PickedFile | null> {
  if (isNative()) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const { readFile } = await import("@tauri-apps/plugin-fs");

    const rawPath = usesAndroidDocuments() ? await pickAndroidDocument() : await open({
      multiple: false,
      filters: [
        {
          name: "ActOne screenplay",
          extensions: ["actone", "fountain"],
        },
      ],
    });

    if (!rawPath) {
      return null;
    }

    const resolvedPath = usesAndroidDocuments() ? rawPath : (await resolveFilePath(rawPath)) || rawPath;
    const resolvedName =
      (await getDisplayName(rawPath)) || (await getDisplayName(resolvedPath));
    const fallbackName = resolvedPath.split(/[\\/]/).pop() || "Screenplay.actone";
    const name = resolvedName || fallbackName;

    return {
      name,
      bytes: await readFile(resolvedPath),
      path: resolvedPath,
    };
  }

  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".actone,.fountain";

    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }

      try {
        const arrayBuffer = await file.arrayBuffer();
        resolve({
          name: file.name,
          bytes: new Uint8Array(arrayBuffer),
        });
      } catch (error) {
        reject(error);
      }
    };

    input.addEventListener("cancel", () => {
      resolve(null);
    });

    input.click();
  });
}

export async function pickScreenplayImport(): Promise<PickedFile | null> {
  if (isNative()) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const { readFile } = await import("@tauri-apps/plugin-fs");
    const rawPath = usesAndroidDocuments() ? await pickAndroidDocument() : await open({
      multiple: false,
      filters: [{ name: "Document", extensions: ["md", "markdown", "pdf", "fountain", "fdx", "fadein", "excalidraw"] }],
    });
    if (!rawPath) return null;

    const resolvedPath = usesAndroidDocuments() ? rawPath : (await resolveFilePath(rawPath)) || rawPath;
    const name = (await getDisplayName(rawPath)) ||
      (await getDisplayName(resolvedPath)) ||
      resolvedPath.split(/[\\/]/).pop() || "Screenplay";
    return { name, bytes: await readFile(resolvedPath), path: resolvedPath };
  }

  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".md,.markdown,.pdf,.fountain,.fdx,.fadein,.excalidraw";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) { resolve(null); return; }
      try {
        resolve({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) });
      } catch (error) {
        reject(error);
      }
    });
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}

export async function writeDocument(
  name: string,
  bytes: Uint8Array,
  mime: string
): Promise<boolean> {
  if (isNative()) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeFile } = await import("@tauri-apps/plugin-fs");

    const extension = name.split(".").pop()!;
    const path = usesAndroidDocuments() ? await pickAndroidDocument(name, mime) : await save({
      defaultPath: name,
      filters: [
        {
          name: extension === "pdf" ? "PDF document" : extension === "md" ? "Markdown document" : "ActOne project",
          extensions: [extension],
        },
      ],
    });

    if (!path) {
      return false;
    }

    await writeFile(path, bytes);
    return true;
  }

  const blob = new Blob([new Uint8Array(bytes)], { type: mime });
  const url = URL.createObjectURL(blob);

  window.dispatchEvent(
    new CustomEvent("actone-download", { detail: { url, name } })
  );

  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 30 * 60_000);

  return true;
}
