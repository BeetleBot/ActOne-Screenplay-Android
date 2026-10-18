import { useEffect, useRef, useState, useCallback } from "react";
import { EditorView } from "@codemirror/view";
import { undo, redo } from "@codemirror/commands";
import { ScreenplayEditor } from "./editor/ScreenplayEditor";
import {
  extractFountainTitle,
  newProject,
  openProject,
  projectBytes,
  safeFileName,
  updateProjectText,
  type Project,
} from "./document/project";
import {
  loadDraft,
  queueDraftSave,
  recentDrafts,
  type RecentProject,
} from "./document/storage";
import {
  checkStoragePermission,
  pickProject,
  pickSaveLocation,
  requestStoragePermission,
  writeDocument,
  writeToPath,
} from "./platform/files";
import { WelcomeScreen } from "./components/WelcomeScreen";
import { PermissionGate } from "./components/PermissionGate";
import { CommandPalette, type WriterCommand } from "./components/CommandPalette";
import { EditorHeader } from "./components/EditorHeader";
import { FloatingCommandButton } from "./components/FloatingCommandButton";
import { NewProjectDialog } from "./components/NewProjectDialog";
import { RenameProjectDialog } from "./components/RenameProjectDialog";
import { ScriptSelectorSheet } from "./components/ScriptSelectorSheet";
import { ToastNotification } from "./components/ToastNotification";

type ActivePanel = "commands" | "rename" | "scripts" | "newProject" | null;

export function projectNameFromPath(path: string, fallback = "Untitled"): string {
  if (path.startsWith("browser-handle:")) {
    const parts = path.split(":");
    return parts.slice(2).join(":").replace(/\.actone$/i, "") || fallback;
  }

  if (path.startsWith("browser-download:")) {
    return path.replace(/^browser-download:/, "").replace(/\.actone$/i, "") || fallback;
  }

  try {
    const decoded = decodeURIComponent(path);
    const last = decoded.split(/[\\/]/).pop() || "";
    const clean = last.replace(/\.(actone|fountain|zip)$/i, "").trim();

    // Android ContentProvider URIs often end in an internal numeric ID (e.g. /document/12 or /1000000034)
    if (!clean || /^(msf:)?\d+$/.test(clean)) {
      return fallback;
    }

    return clean;
  } catch {
    return fallback;
  }
}

export function shouldTriggerAutosave(timeSinceSave: number, timeSinceEdit: number): boolean {
  return timeSinceSave >= 60_000 && timeSinceEdit >= 2_000;
}

export function App() {
  const [project, setProject] = useState<Project | null>(null);
  const currentProjectRef = useRef<Project | null>(null);
  const viewRef = useRef<EditorView | null>(null);

  const [welcome, setWelcome] = useState(true);
  const [recent, setRecent] = useState<RecentProject[]>([]);
  const [panel, setPanel] = useState<ActivePanel>(null);
  const [renameDefaultName, setRenameDefaultName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [download, setDownload] = useState<{ url: string; name: string } | null>(null);
  const [status, setStatus] = useState("Saved");
  const [typewriter, setTypewriter] = useState(false);
  const [hideMarkup, setHideMarkup] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  const lastSaveTime = useRef(Date.now());
  const lastEditTime = useRef(0);
  const isDirty = useRef(false);
  const isSaving = useRef(false);
  const messageTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    void checkStoragePermission().then((granted) => {
      setHasPermission(granted);
    });
  }, []);

  useEffect(() => {
    const handleCheck = () => {
      void checkStoragePermission().then((granted) => {
        if (granted) {
          setHasPermission(true);
        }
      });
    };

    window.addEventListener("focus", handleCheck);

    const handleVis = () => {
      if (document.visibilityState === "visible") {
        handleCheck();
      }
    };

    document.addEventListener("visibilitychange", handleVis);

    return () => {
      window.removeEventListener("focus", handleCheck);
      document.removeEventListener("visibilitychange", handleVis);
    };
  }, []);

  const notify = useCallback((text: string) => {
    setMessage(text);
    if (messageTimeoutRef.current) {
      window.clearTimeout(messageTimeoutRef.current);
    }
    messageTimeoutRef.current = window.setTimeout(() => {
      setMessage("");
    }, 6000);
  }, []);

  function cleanErrorMessage(error: unknown): string {
    if (!error) {
      return "An unexpected error occurred.";
    }

    const raw = error instanceof Error ? error.message : String(error);
    if (/Permission Denial|MANAGE_DOCUMENTS|grantUriPermission/i.test(raw)) {
      return "Cannot overwrite original file (read-only folder). Your changes are safely saved on this device.";
    }

    return raw;
  }

  const report = useCallback((error: unknown) => {
    notify(cleanErrorMessage(error));
  }, [notify]);

  function commit(next: Project) {
    currentProjectRef.current = next;
    setProject(next);
  }

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      report(error);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    recentDrafts()
      .then(setRecent)
      .catch(report);
  }, [report]);

  useEffect(() => {
    const ready = (event: Event) => {
      const customEvent = event as CustomEvent<{ url: string; name: string }>;
      setDownload(customEvent.detail);
    };

    window.addEventListener("actone-download", ready);
    return () => {
      window.removeEventListener("actone-download", ready);
    };
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    const resize = () => {
      document.documentElement.style.setProperty(
        "--app-height",
        `${viewport?.height ?? window.innerHeight}px`
      );
    };

    resize();
    viewport?.addEventListener("resize", resize);
    return () => {
      viewport?.removeEventListener("resize", resize);
    };
  }, []);

  async function saveCurrentProject() {
    const snapshot = currentProjectRef.current;
    if (!snapshot || isSaving.current) {
      return;
    }

    isSaving.current = true;
    setStatus("Saving…");

    try {
      const bytes = projectBytes(snapshot);
      let wroteToFile = false;
      let readOnlyNotice: string | null = null;

      // 1. Always save to local device storage (IndexedDB) first so changes are NEVER lost
      await queueDraftSave(snapshot);

      // 2. If a file path exists on disk, try writing back to it
      if (snapshot.filePath) {
        try {
          await writeToPath(snapshot.filePath, bytes);
          wroteToFile = true;
        } catch (err: unknown) {
          const errStr = err instanceof Error ? err.message : String(err);
          if (/Permission Denial|permission|read-only|access denied/i.test(errStr)) {
            // Detach read-only filePath so background autosaves don't repeatedly fail
            snapshot.filePath = undefined;
            if (currentProjectRef.current) {
              currentProjectRef.current.filePath = undefined;
            }
            readOnlyNotice = "Original file is in a read-only folder (like Downloads). Your changes are safely saved on this device. Use 'Save .actone copy' to export.";
          } else {
            throw err;
          }
        }
      }

      lastSaveTime.current = Date.now();
      isDirty.current = false;
      setStatus(wroteToFile ? "Saved to file" : "Saved on device");

      if (readOnlyNotice) {
        notify(readOnlyNotice);
      }
    } catch (error) {
      setStatus("Save failed");
      report(error);
    } finally {
      isSaving.current = false;
    }
  }

  // Autosave check: Every 500ms, triggers when inactive for 2s after 1 min since save
  useEffect(() => {
    const interval = window.setInterval(() => {
      const snapshot = currentProjectRef.current;
      if (!snapshot || !isDirty.current || isSaving.current) {
        return;
      }

      const now = Date.now();
      const timeSinceSave = now - lastSaveTime.current;
      const timeSinceEdit = now - lastEditTime.current;

      if (shouldTriggerAutosave(timeSinceSave, timeSinceEdit)) {
        void saveCurrentProject();
      }
    }, 500);

    return () => {
      clearInterval(interval);
    };
  }, []);

  async function flush() {
    if (currentProjectRef.current) {
      if (isDirty.current) {
        await saveCurrentProject();
      } else {
        await queueDraftSave(currentProjectRef.current);
      }
    }
  }

  useEffect(() => {
    const handleHide = () => {
      void flush();
    };

    document.addEventListener("visibilitychange", handleHide);
    window.addEventListener("pagehide", handleHide);

    return () => {
      document.removeEventListener("visibilitychange", handleHide);
      window.removeEventListener("pagehide", handleHide);
    };
  }, []);

  async function startNewProject(chosenName: string) {
    await flush();

    const projectTitle = chosenName.trim() || "Untitled";
    const safeBase = safeFileName(projectTitle, "actone");
    const chosenPath = await pickSaveLocation(safeBase);

    // User canceled file dialog: do not proceed with project creation
    if (!chosenPath) {
      return;
    }

    const next = newProject(projectTitle, chosenPath);
    const initialBytes = projectBytes(next);
    await writeToPath(chosenPath, initialBytes);
    await queueDraftSave(next);

    lastSaveTime.current = Date.now();
    lastEditTime.current = 0;
    isDirty.current = false;
    setStatus("Saved to file");

    commit(next);
    setWelcome(false);
  }

  function promptNewProject() {
    setPanel("newProject");
  }

  async function open() {
    await flush();

    const file = await pickProject();
    if (!file) {
      return;
    }

    const cleanName = projectNameFromPath(file.name || file.path || "Untitled", "Untitled");
    let next: Project;

    if (/\.fountain$/i.test(file.name)) {
      const fountainContent = new TextDecoder().decode(file.bytes).replace(/\r\n/g, "\n");
      const fountainTitle = extractFountainTitle(fountainContent);
      const effectiveName = (cleanName && cleanName !== "Untitled" && !/^\d+$/.test(cleanName))
        ? cleanName
        : (fountainTitle || "Untitled");
      next = updateProjectText(newProject(effectiveName, file.path), fountainContent, 0);
    } else {
      next = openProject(file.bytes, cleanName, file.path);
    }

    await queueDraftSave(next);
    lastSaveTime.current = Date.now();
    lastEditTime.current = 0;
    isDirty.current = false;
    setStatus(file.path ? "Saved to file" : "Saved on device");

    commit(next);
    setWelcome(false);
  }

  async function home() {
    await flush();
    const drafts = await recentDrafts();
    setRecent(drafts);
    setWelcome(true);
  }

  async function saveFile() {
    const snapshot = currentProjectRef.current;
    if (!snapshot) {
      return;
    }

    await flush();
    const success = await writeDocument(
      safeFileName(snapshot.name, "actone"),
      projectBytes(snapshot),
      "application/octet-stream"
    );

    if (success) {
      notify(".actone copy saved.");
    }
  }

  async function exportPdf() {
    const snapshot = currentProjectRef.current;
    if (!snapshot) {
      return;
    }

    await flush();
    const { screenplayPdf } = await import("./pdf/exportPdf");
    const script = snapshot.bundle.scripts[snapshot.activeScript];
    const bytes = await screenplayPdf(script.content, snapshot.name);

    const success = await writeDocument(
      safeFileName(snapshot.name, "pdf"),
      bytes,
      "application/pdf"
    );

    if (success) {
      notify("PDF exported.");
    }
  }

  function promptRename() {
    const currentName = currentProjectRef.current?.name;
    const initial = currentName && !/^\d+$/.test(currentName) ? currentName : "";
    setRenameDefaultName(initial);
    setPanel("rename");
  }

  const commands: WriterCommand[] = [
    {
      id: "home",
      label: "Go to Welcome screen",
      keywords: "home recent documents",
      run: () => void perform(home),
    },
    {
      id: "new",
      label: "New project",
      keywords: "create draft project",
      run: promptNewProject,
    },
    {
      id: "open",
      label: "Open .actone",
      keywords: "import fountain file project",
      run: () => void perform(open),
    },
    {
      id: "save",
      label: "Save",
      keywords: "save write disk",
      run: () => void perform(saveCurrentProject),
    },
    {
      id: "saveCopy",
      label: "Save .actone copy",
      keywords: "download file save as copy",
      run: () => void perform(saveFile),
    },
    {
      id: "pdf",
      label: "Export PDF",
      keywords: "print document",
      run: () => void perform(exportPdf),
    },
    {
      id: "rename",
      label: "Rename screenplay",
      keywords: "title name",
      run: promptRename,
    },
    {
      id: "scripts",
      label: "Switch screenplay in project",
      keywords: "script episode files",
      run: () => setPanel("scripts"),
    },
    {
      id: "typewriter",
      label: `${typewriter ? "Disable" : "Enable"} typewriter mode`,
      keywords: "center cursor focus",
      run: () => setTypewriter((value) => !value),
    },
    {
      id: "markup",
      label: `${hideMarkup ? "Show" : "Hide"} Fountain markup`,
      keywords: "syntax formatting markers",
      run: () => setHideMarkup((value) => !value),
    },
    {
      id: "undo",
      label: "Undo",
      keywords: "edit",
      run: () => {
        if (viewRef.current) {
          undo(viewRef.current);
        }
      },
    },
    {
      id: "redo",
      label: "Redo",
      keywords: "edit",
      run: () => {
        if (viewRef.current) {
          redo(viewRef.current);
        }
      },
    },
  ];

  const displayName = project
    ? (/^\d+$/.test(project.name) ? "Untitled" : project.name)
    : "";

  return (
    <>
      <div className="app-surface" inert={panel !== null || busy}>
        {hasPermission === false ? (
          <PermissionGate
            onRequest={() => void requestStoragePermission()}
            busy={busy}
          />
        ) : welcome || !project ? (
          <WelcomeScreen
            recent={recent}
            onNew={promptNewProject}
            onOpen={() => void perform(open)}
            onRecent={(id) => {
              void perform(async () => {
                await flush();
                const draft = await loadDraft(id);
                lastSaveTime.current = Date.now();
                lastEditTime.current = 0;
                isDirty.current = false;
                setStatus(draft.filePath ? "Saved to file" : "Saved on device");
                commit(draft);
                setWelcome(false);
              });
            }}
            busy={busy}
          />
        ) : (
          <main className="writer">
            <EditorHeader
              displayName={displayName}
              status={status}
              typewriter={typewriter}
              visible={headerVisible}
              onRename={promptRename}
            />

            <ScreenplayEditor
              sessionKey={`${project.id}:${project.activeScript}`}
              initialText={project.bundle.scripts[project.activeScript].content}
              initialCursor={project.cursor}
              viewRef={viewRef}
              typewriter={typewriter}
              hideMarkup={hideMarkup}
              onChange={(text, cursor) => {
                setHeaderVisible(false);
                if (currentProjectRef.current) {
                  lastEditTime.current = Date.now();
                  isDirty.current = true;
                  setStatus("Unsaved changes");
                  commit(updateProjectText(currentProjectRef.current, text, cursor));
                }
              }}
              onCursorChange={(cursor) => {
                if (currentProjectRef.current) {
                  currentProjectRef.current = {
                    ...currentProjectRef.current,
                    cursor,
                  };
                }
              }}
              onUserScroll={() => {
                setHeaderVisible(true);
              }}
            />

            <FloatingCommandButton onClick={() => setPanel("commands")} />
          </main>
        )}
      </div>

      {panel === "commands" && (
        <CommandPalette
          commands={commands}
          onClose={() => setPanel(null)}
        />
      )}

      <NewProjectDialog
        open={panel === "newProject"}
        onClose={() => setPanel(null)}
        onSubmit={(enteredName) => {
          setPanel(null);
          void perform(() => startNewProject(enteredName));
        }}
      />

      <RenameProjectDialog
        open={panel === "rename"}
        initialName={renameDefaultName}
        onClose={() => setPanel(null)}
        onRename={(newName) => {
          if (currentProjectRef.current) {
            isDirty.current = true;
            commit({
              ...currentProjectRef.current,
              name: newName,
              updatedAt: Date.now(),
            });
          }
        }}
      />

      <ScriptSelectorSheet
        open={panel === "scripts"}
        project={project}
        onClose={() => setPanel(null)}
        onSelectScript={(scriptIndex) => {
          if (currentProjectRef.current) {
            commit({
              ...currentProjectRef.current,
              activeScript: scriptIndex,
              cursor: 0,
            });
          }
        }}
      />

      {busy && (
        <div className="busy-overlay" role="status">
          Working…
        </div>
      )}

      <ToastNotification
        message={message}
        download={download}
        onClose={() => setMessage("")}
      />
    </>
  );
}
