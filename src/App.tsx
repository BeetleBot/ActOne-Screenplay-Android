import { useEffect, useRef, useState, useCallback } from "react";
import { EditorView } from "@codemirror/view";
import { undo, redo } from "@codemirror/commands";
import { ScreenplayEditor } from "./editor/ScreenplayEditor";
import {
  addScriptToProject,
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
  recordRecentProject,
  recentDrafts,
  removeRecentProject,
  type RecentProject,
} from "./document/storage";
import {
  checkStoragePermission,
  pickProject,
  pickScreenplayImport,
  pickSaveLocation,
  requestStoragePermission,
  writeDocument,
  writeToPath,
} from "./platform/files";
import { WelcomeScreen } from "./components/WelcomeScreen";
import { PermissionGate } from "./components/PermissionGate";
import type { WriterCommand } from "./components/CommandPalette";
import { EditorTopBar } from "./components/EditorTopBar";
import { EditorBottomBar } from "./components/EditorBottomBar";
import { NewProjectDialog } from "./components/NewProjectDialog";
import { RenameProjectDialog } from "./components/RenameProjectDialog";
import { DocumentDropdownMenu } from "./components/DocumentDropdownMenu";
import { ToastNotification } from "./components/ToastNotification";
import { PdfExportPage } from "./components/pdf/PdfExportPage";
import { pdfSettingsFromProject, type PdfSettings } from "./pdf/pdfSettings";
import { ScreenplayExportPage } from "./components/ScreenplayExportPage";
import { importScreenplay } from "./screenplay/importScreenplay";
import { screenplayExportBytes, type ScreenplayExportSettings } from "./screenplay/exportScreenplay";

type ActivePanel = "commands" | "rename" | "scripts" | "newProject" | "pdf" | "screenplayExport" | null;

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

    const isContentUri = path.startsWith("content://");
    if (isContentUri && (/^(msf:)?\d+$/.test(clean) || !clean)) {
      return fallback;
    }

    if (!clean) {
      return fallback;
    }

    return clean;
  } catch {
    return fallback;
  }
}

export function getDocumentPillTitle(project: Project | null): string {
  if (!project) return "Untitled.actone";

  let actoneName = project.name?.trim();
  if (!actoneName || actoneName === "Untitled" || actoneName.startsWith("msf:")) {
    actoneName = "Untitled.actone";
  } else {
    if (!actoneName.endsWith(".actone")) {
      actoneName = `${actoneName}.actone`;
    }
  }

  const activeScript = project.bundle.scripts[project.activeScript];
  let docFileName = "";
  if (activeScript) {
    const rawFile = activeScript.fileName?.split("/").pop() || activeScript.name;
    const ext = activeScript.type === "markdown" ? ".md" : ".fountain";
    if (rawFile.includes(".")) {
      docFileName = rawFile;
    } else {
      docFileName = `${rawFile}${ext}`;
    }
  } else {
    docFileName = "Screenplay.fountain";
  }

  return `${actoneName} -> ${docFileName}`;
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
  const [dropdownAnchor, setDropdownAnchor] = useState<HTMLElement | null>(null);
  const [renameDefaultName, setRenameDefaultName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [download, setDownload] = useState<{ url: string; name: string } | null>(null);
  const [status, setStatus] = useState("Saved");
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
      void recentDrafts().then(setRecent);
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
    let lastHeight = window.visualViewport?.height ?? window.innerHeight;
    const updateAppHeight = () => {
      const height = window.visualViewport?.height ?? window.innerHeight;
      document.documentElement.style.setProperty(
        "--app-height",
        `${height}px`
      );
      if (height < lastHeight - 80) {
        setHeaderVisible(false);
      } else if (height > lastHeight + 80) {
        setHeaderVisible(true);
      }
      lastHeight = height;
    };

    updateAppHeight();
    window.visualViewport?.addEventListener("resize", updateAppHeight);
    window.addEventListener("resize", updateAppHeight);
    return () => {
      window.visualViewport?.removeEventListener("resize", updateAppHeight);
      window.removeEventListener("resize", updateAppHeight);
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

      // Write directly to disk at snapshot.filePath
      if (snapshot.filePath) {
        try {
          await writeToPath(snapshot.filePath, bytes);
          wroteToFile = true;
          recordRecentProject(snapshot);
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

  const handleBackToWelcome = useCallback(async () => {
    try {
      if (currentProjectRef.current && (isDirty.current || status !== "Saved to file")) {
        await saveCurrentProject();
      }
    } catch (error) {
      report(error);
    } finally {
      setWelcome(true);
      void recentDrafts().then(setRecent);
    }
  }, [saveCurrentProject, report, status]);

  // Android hardware/gesture back and browser history back handling
  useEffect(() => {
    const handleBack = () => {
      if (!welcome) {
        void handleBackToWelcome();
        return true;
      }
      return false;
    };

    (window as unknown as { __handleAndroidBack?: () => boolean }).__handleAndroidBack = handleBack;

    const onPopState = () => {
      if (!welcome) {
        void handleBackToWelcome();
      }
    };
    window.addEventListener("popstate", onPopState);

    return () => {
      delete (window as unknown as { __handleAndroidBack?: () => boolean }).__handleAndroidBack;
      window.removeEventListener("popstate", onPopState);
    };
  }, [welcome, handleBackToWelcome]);

  useEffect(() => {
    if (!welcome) {
      window.history.pushState({ page: "editor" }, "");
    }
  }, [welcome]);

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
    if (currentProjectRef.current && isDirty.current) {
      await saveCurrentProject();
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
    recordRecentProject(next);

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

    recordRecentProject(next);
    lastSaveTime.current = Date.now();
    lastEditTime.current = 0;
    isDirty.current = false;
    setStatus(file.path ? "Saved to file" : "Saved on device");

    commit(next);
    setWelcome(false);
  }

  async function importFile() {
    await flush();
    const file = await pickScreenplayImport();
    if (!file) return;

    const fountain = await importScreenplay(file);
    const sourceName = file.name.replace(/\.(pdf|fountain|fdx|fadein)$/i, "").trim();
    const title = sourceName || extractFountainTitle(fountain) || "Screenplay";
    const path = await pickSaveLocation(safeFileName(title, "actone"));
    if (!path) return;

    const next = updateProjectText(newProject(title, path), fountain, 0);
    next.bundle.scripts[0].name = title;
    next.bundle.scripts[0].fileName = `files/${safeFileName(title, "fountain")}`;
    await writeToPath(path, projectBytes(next));
    recordRecentProject(next);
    lastSaveTime.current = Date.now();
    lastEditTime.current = 0;
    isDirty.current = false;
    setStatus("Saved to file");
    commit(next);
    setWelcome(false);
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

  function persistPdfSettings(settings: PdfSettings) {
    const snapshot = currentProjectRef.current;
    if (!snapshot) return;
    isDirty.current = true;
    lastEditTime.current = Date.now();
    commit({ ...snapshot, updatedAt: Date.now(), bundle: { ...snapshot.bundle, settings: {
      ...snapshot.bundle.settings,
      pdfExportSettings: settings,
      elementFormats: settings.elementFormats,
      sceneNumberMode: settings.sceneNumberMode,
      exportSceneColors: settings.exportSceneColors,
      watermarkSettings: settings.watermarkSettings,
    } } });
  }

  async function exportPdf(settings: PdfSettings, fileName: string): Promise<boolean> {
    const snapshot = currentProjectRef.current;
    if (!snapshot) {
      return false;
    }

    await flush();
    const { screenplayPdf } = await import("./pdf/exportPdf");
    const script = snapshot.bundle.scripts[snapshot.activeScript];
    const bytes = await screenplayPdf(script.content, settings);

    const success = await writeDocument(
      safeFileName(fileName.replace(/\.pdf$/i, ""), "pdf"),
      bytes,
      "application/pdf"
    );

    if (success) {
      notify("PDF exported.");
    }
    return success;
  }

  async function exportScreenplay(settings: ScreenplayExportSettings, fileName: string): Promise<boolean> {
    await flush();
    const snapshot = currentProjectRef.current;
    if (!snapshot) return false;
    const script = snapshot.bundle.scripts[snapshot.activeScript];
    const bytes = await screenplayExportBytes(script.content, settings);
    const name = safeFileName(fileName.replace(/\.(fountain|fdx|fadein)$/i, ""), settings.format);
    const mime = settings.format === "fdx" ? "application/xml" :
      settings.format === "fountain" ? "text/plain" : "application/zip";
    const success = await writeDocument(name, bytes, mime);
    if (success) notify(`${settings.format === "fdx" ? "FDX" : settings.format === "fadein" ? "Fade In" : "Fountain"} exported.`);
    return success;
  }

  function promptRename() {
    const currentName = currentProjectRef.current?.name;
    const initial = currentName && !/^\d+$/.test(currentName) ? currentName : "";
    setRenameDefaultName(initial);
    setPanel("rename");
  }

  const commands: WriterCommand[] = [
    {
      id: "new",
      label: "New project",
      keywords: "create draft project",
      run: promptNewProject,
    },
    {
      id: "open",
      label: "Open .actone",
      keywords: "file project",
      run: () => void perform(open),
    },
    {
      id: "importScreenplay",
      label: "Import Screenplay",
      keywords: "pdf fountain fdx fadein final draft",
      run: () => void perform(importFile),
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
      run: () => setPanel("pdf"),
    },
    {
      id: "screenplayExport",
      label: "Export Screenplay",
      keywords: "fountain fdx fadein final draft file",
      run: () => setPanel("screenplayExport"),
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

  const displayName = getDocumentPillTitle(project);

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
            onImport={() => void perform(importFile)}
            onRecent={(id) => {
              void perform(async () => {
                await flush();
                try {
                  const draft = await loadDraft(id);
                  lastSaveTime.current = Date.now();
                  lastEditTime.current = 0;
                  isDirty.current = false;
                  setStatus(draft.filePath ? "Saved to file" : "Saved on device");
                  commit(draft);
                  setWelcome(false);
                } finally {
                  setRecent(await recentDrafts());
                }
              });
            }}
            onRemoveRecent={(id) => {
              removeRecentProject(id);
              void recentDrafts().then(setRecent);
            }}
            busy={busy}
          />
        ) : (
          <main className="writer">
            <EditorTopBar
              onBack={() => void handleBackToWelcome()}
              onOpenSettings={() => notify("Quick settings coming soon")}
              visible={headerVisible}
            />

            <ScreenplayEditor
              sessionKey={`${project.id}:${project.activeScript}`}
              initialText={project.bundle.scripts[project.activeScript].content}
              initialCursor={project.cursor}
              viewRef={viewRef}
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
              onEditorFocus={() => {
                setHeaderVisible(false);
              }}
            />

            <EditorBottomBar
              displayName={displayName}
              isSaving={status === "Saving…"}
              visible={headerVisible}
              commands={commands}
              onOpenActivityBar={() => notify("Activity bar coming soon")}
              onOpenDocumentMenu={(el) => setDropdownAnchor(el)}
            />
          </main>
        )}
      </div>

      {panel === "pdf" && project && <PdfExportPage
        key={`${project.id}:${project.activeScript}`}
        title={project.bundle.scripts[project.activeScript].name || project.name}
        source={project.bundle.scripts[project.activeScript].content}
        initialSettings={pdfSettingsFromProject(project.bundle.settings)}
        onSettingsChange={persistPdfSettings}
        onClose={() => setPanel(null)}
        onExport={exportPdf}
      />}

      {panel === "screenplayExport" && project && <ScreenplayExportPage
        key={`${project.id}:${project.activeScript}`}
        title={project.bundle.scripts[project.activeScript].name || project.name}
        onClose={() => setPanel(null)}
        onExport={exportScreenplay}
      />}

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

      <DocumentDropdownMenu
        open={Boolean(dropdownAnchor)}
        anchorEl={dropdownAnchor}
        project={project}
        onClose={() => setDropdownAnchor(null)}
        onSelectScript={(scriptIndex) => {
          if (currentProjectRef.current) {
            commit({
              ...currentProjectRef.current,
              activeScript: scriptIndex,
              cursor: 0,
            });
          }
          setDropdownAnchor(null);
        }}
        onAddScript={(name, type) => {
          if (currentProjectRef.current) {
            isDirty.current = true;
            const updated = addScriptToProject(currentProjectRef.current, name, type);
            commit(updated);
            void saveCurrentProject();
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
