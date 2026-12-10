import { readProjectDetails, type ProjectDetails } from "./utils/projectThumbnail";
import { ProjectSettingsDialog } from "./components/ProjectSettingsDialog";
import { manageDocument } from "./document/projectDocuments";
import { trackViewport } from "./platform/viewport";
import { saveProjectToFile } from "./document/project";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, useCallback } from "react";
import { ProseMediaModals } from "./editor/prose/ProseMediaModals";
import { getProseImages, resolveProseImages, type ProseImageRegistry } from "./utils/proseAssets";
import { PageNumberPill } from "./components/pagination/DocumentPagination";
import { EditorView } from "@codemirror/view";
import { undo, redo } from "@codemirror/commands";
import { ScreenplayEditor } from "./editor/ScreenplayEditor";
import {
  addScriptToProject,
  documentExtension,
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
  pickProject,
  readFileFromPath,
  pickScreenplayImport,
  pickSaveLocation,
  writeDocument,
  writeToPath,
} from "./platform/files";
import { ProjectLandingPad } from "./components/ProjectLandingPad";
import { WelcomeScreen } from "./components/WelcomeScreen";
import type { WriterCommand } from "./components/CommandPalette";
import { EditorButtons } from "./components/EditorButtons";
import { ActionDock, DockButton } from "./components/ActionDock";
import { FindReplaceControls } from "./components/search/FindReplaceDock";
import { NewProjectDialog, RenameProjectDialog } from "./components/ProjectDialogs";
import { DocumentDropdownMenu } from "./components/DocumentDropdownMenu";
import { ToastNotification } from "./components/ToastNotification";
import { PdfExportPage } from "./components/pdf/PdfExportPage";
import { pdfSettingsFromProject, type PdfSettings } from "./pdf/pdfSettings";
import { ScreenplayExportPage } from "./components/ScreenplayExportPage";
import { SceneNavigatorPage } from "./components/navigator/SceneNavigatorPage";
import { type NavigatorSession, createNavigatorSession } from "./components/navigator/SceneNavigatorPage";
import { ActivityPages } from "./components/activities/ActivityPages";
import { SettingsPage } from "./components/settings/SettingsPage";
import { TitlePageEditorPage } from "./components/titlePage/TitlePageEditorPage";
import { FixFormattingSheet } from "./components/FixFormattingSheet";
import { StructureTemplatesSheet } from "./components/StructureTemplatesSheet";
import { fixFormatting, type FixFormattingReport } from "./utils/fixFormatting";
import { updateSceneNumbers } from "./parser/FountainParser";
import { useEditorPreferences } from "./components/settings/editorPreferences";
import { readNotepad, readParking, readTasks, updateActivityData, type ActivityDataKey, type ActivityPage, type ParkedItem, type TaskItem } from "./components/activities/activityModel";
import { importScreenplay, screenplayExportBytes, type ScreenplayExportSettings } from "./screenplay/screenplayTransfer";
import { XrayPage } from "./components/xray/XrayPage";
import { updateCharacterProfile, type CharacterProfile } from "./components/xray/xrayProfiles";

import type { CanvasDockActions } from "./editor/canvas/CanvasEditor";
const CanvasEditor = lazy(() => import("./editor/canvas/CanvasEditor").then(({ CanvasEditor }) => ({ default: CanvasEditor })));

type ActivePanel = "projectSettings" | "commands" | "rename" | "scripts" | "newProject" | "pdf" | "screenplayExport" | "navigator" | "settings" | "titlePage" | "xray" | "structures" | ActivityPage | null;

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
    const ext = "." + documentExtension(activeScript.type);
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

export function shouldTriggerAutosave(timeSinceSave: number, timeSinceEdit: number, interval = 60_000): boolean {
  return timeSinceSave >= interval && timeSinceEdit >= 2_000;
}

export function App() {
  const navigatorSessions = useRef(new Map<string, NavigatorSession>());
  const [project, setProject] = useState<Project | null>(null);
  const currentProjectRef = useRef<Project | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [paginationEditor, setPaginationEditor] = useState<EditorView | null>(null);

  const [welcome, setWelcome] = useState(true);
  const [recent, setRecent] = useState<RecentProject[]>([]);
  const [panel, setPanel] = useState<ActivePanel>(null);
  const [findOpen, setFindOpen] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [canvasDockActions, setCanvasDockActions] = useState<CanvasDockActions | null>(null);
  const [dropdownAnchor, setDropdownAnchor] = useState<HTMLElement | null>(null);
  const [renameDefaultName, setRenameDefaultName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [download, setDownload] = useState<{ url: string; name: string } | null>(null);
  const [status, setStatus] = useState("Saved");
  const { preferences, updatePreferences } = useEditorPreferences();
  const hideMarkup = preferences.hideMarkup;
  const [prosePreview, setProsePreview] = useState(true);
  const [proseTableOpen, setProseTableOpen] = useState(false);
  const proseImagePickerRef = useRef<(() => void) | null>(null);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [fixFormattingReport, setFixFormattingReport] = useState<FixFormattingReport | null>(null);

  const lastSaveTime = useRef(Date.now());
  const lastEditTime = useRef(0);
  const isDirty = useRef(false);
  const isSaving = useRef(false);
  const flushCanvas = useRef<(() => void) | null>(null);
  const pendingSave = useRef<Promise<boolean> | null>(null);
  const messageTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const handleCheck = () => {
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
      return "Storage access was denied. Your changes are unsaved. Grant access or save a .actone copy before leaving.";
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

  async function perform(action: () => Promise<unknown>) {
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

  useEffect(() => trackViewport((visible) => {
    setKeyboardVisible(visible);
    setHeaderVisible(!visible);
  }), []);

  async function saveCurrentProject(): Promise<boolean> {
    flushCanvas.current?.();
    if (pendingSave.current) return pendingSave.current;
    const snapshot = currentProjectRef.current;
    if (!snapshot) return true;

    isSaving.current = true;
    setStatus("Saving...");
    const saving = (async () => {
      try {
        await saveProjectToFile(snapshot);
        lastSaveTime.current = Date.now();
        // An edit made during the write belongs to the next save.
        const latest = currentProjectRef.current;
        const unchanged = latest?.id === snapshot.id && latest.bundle === snapshot.bundle;
        if (unchanged) isDirty.current = false;
        setStatus(unchanged ? "Saved to file" : "Unsaved changes");
        return true;
      } catch (error) {
        isDirty.current = true;
        setStatus("Save failed - changes unsaved");
        report(error);
        return false;
      } finally {
        isSaving.current = false;
        pendingSave.current = null;
      }
    })();
    pendingSave.current = saving;
    return saving;
  }

  const handleBackToWelcome = useCallback(async () => {
    flushCanvas.current?.();
    if (currentProjectRef.current) {
      if (isDirty.current || pendingSave.current) {
        await pendingSave.current;
        flushCanvas.current?.();
        while (isDirty.current) {
          if (!await saveCurrentProject()) return;
        }
      }
    }
    setFindOpen(false);
    currentProjectRef.current = null;
    setProject(null);
    setWelcome(true);
    void recentDrafts().then(setRecent).catch(report);
  }, [saveCurrentProject, report]);

  // Android hardware/gesture back and browser history back handling
  useEffect(() => {
    const handleBack = () => {
      // 1. If an active modal dialog/sheet has registered a back handler, let it close first
      const handled = window.dispatchEvent(new CustomEvent("actone:back-pressed", { cancelable: true }));
      if (!handled) {
        return true;
      }

      // 2. If dropdown menu (e.g. project files dropup) is open, close it
      if (dropdownAnchor) {
        setDropdownAnchor(null);
        return true;
      }

      // 3. If navigator is open, pass back event into it (closes overlay panel first, then navigator)
      if (panel === "navigator") {
        window.dispatchEvent(new Event("actone:navigator-back", { cancelable: true }));
        return true;
      }

      // 4. If any top-level panel is open (PDF, Export, Rename, etc.), close it
      if (panel !== null) {
        setPanel(null);
        return true;
      }

      // 5. Only when on the bare editor screen with nothing open, back gesture goes to Welcome screen
      if (!welcome) {
        void handleBackToWelcome();
        return true;
      }
      return false;
    };

    (window as unknown as { __handleAndroidBack?: () => boolean }).__handleAndroidBack = handleBack;

    const onPopState = () => {
      handleBack();
    };
    window.addEventListener("popstate", onPopState);

    return () => {
      delete (window as unknown as { __handleAndroidBack?: () => boolean }).__handleAndroidBack;
      window.removeEventListener("popstate", onPopState);
    };
  }, [welcome, handleBackToWelcome, panel, dropdownAnchor]);

  useEffect(() => {
    if (!welcome) {
      window.history.pushState({ page: "editor" }, "");
    }
  }, [welcome]);

  // Respect the chosen desktop interval and wait until typing has been idle for 2s.
  useEffect(() => {
    if (!preferences.autoSaveEnabled) return;
    const interval = window.setInterval(() => {
      const snapshot = currentProjectRef.current;
      if (!snapshot || !isDirty.current || isSaving.current) {
        return;
      }

      const now = Date.now();
      const timeSinceSave = now - lastSaveTime.current;
      const timeSinceEdit = now - lastEditTime.current;

      if (shouldTriggerAutosave(timeSinceSave, timeSinceEdit, preferences.autoSaveInterval)) {
        void saveCurrentProject();
      }
    }, 500);

    return () => {
      clearInterval(interval);
    };
  }, [preferences.autoSaveEnabled, preferences.autoSaveInterval]);

  async function flush() {
    await pendingSave.current;
    flushCanvas.current?.();
    while (currentProjectRef.current && isDirty.current) {
      if (!await saveCurrentProject()) {
        throw new Error("Your changes could not be saved. Keep this screenplay open or save a .actone copy.");
      }
    }
  }

  useEffect(() => {
    if (!(typeof window !== "undefined" && "__TAURI_INTERNALS__" in window) || !/Android/i.test(navigator.userAgent)) return;
    let cancelled = false;
    let opening = false;
    let requested = false;
    async function openIncoming() {
      requested = true;
      if (opening) return;
      opening = true;
      try {
        const { invoke } = await import("@tauri-apps/api/core");
        while (!cancelled) {
          requested = false;
          await flush();
          const file = await invoke<{ path: string; name: string; copied: boolean; error?: string } | null>("take_open_document");
          if (!file) {
            if (requested) continue;
            break;
          }
          if (file.error) { report(new Error(file.error)); continue; }
          const bytes = await readFileFromPath(file.path);
          if (!bytes) { report(new Error("Could not read this screenplay.")); continue; }
          const next = await openProject(bytes, projectNameFromPath(file.name), file.path);
          lastSaveTime.current = Date.now();
          lastEditTime.current = 0;
          isDirty.current = false;
          commit(next);
          setPanel(null);
          setWelcome(false);
          setStatus("Saved to file");
          if (file.copied) {
            notify("Choose where to save this screenplay to keep your changes.");
            const savePath = await pickSaveLocation(safeFileName(projectNameFromPath(file.name), "actone"));
            if (savePath) {
              const currentLatest = currentProjectRef.current ?? next;
              const savedProject = { ...currentLatest, filePath: savePath };
              await saveProjectToFile(savedProject);
              commit(savedProject);
              recordRecentProject(savedProject);
              notify("Screenplay linked and saved to storage.");
            } else {
              setStatus("Unsaved changes");
              notify("Editing an unsaved copy. Tap Save to link it to your files.");
            }
          } else {
            recordRecentProject(next);
          }
        }
      } catch (error) { report(error); }
      finally { opening = false; }
    }
    const ready = () => { void openIncoming(); };
    window.addEventListener("actone:open-document", ready);
    ready();
    return () => { cancelled = true; window.removeEventListener("actone:open-document", ready); };
  }, [notify, report]);

  useEffect(() => {
    const handleHide = () => {
      void flush().catch(report);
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

    const next = newProject(projectTitle, chosenPath, true);
    const initialBytes = await projectBytes(next);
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
      const path = await pickSaveLocation(safeFileName(effectiveName, "actone"));
      if (!path) return;
      next = updateProjectText(newProject(effectiveName, path), fountainContent, 0);
      await saveProjectToFile(next);
    } else {
      next = await openProject(file.bytes, cleanName, file.path);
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

    const type = /\.excalidraw$/i.test(file.name) ? "canvas" : /\.(md|markdown)$/i.test(file.name) ? "markdown" : "fountain";
    const fountain = type === "fountain" ? await importScreenplay(file) : new TextDecoder().decode(file.bytes).replace(/\r\n/g, "\n");
    if (type === "canvas") {
      const { loadFromBlob } = await import("@excalidraw/excalidraw");
      try {
        await loadFromBlob(new Blob([fountain], { type: "application/json" }), null, null);
      } catch {
        throw new Error("This .excalidraw file could not be opened.");
      }
    }
    const sourceName = file.name.replace(/\.(pdf|fountain|fdx|fadein|md|markdown|excalidraw)$/i, "").trim();
    const title = sourceName || extractFountainTitle(fountain) || "Screenplay";
    const snapshot = currentProjectRef.current;
    if (!welcome && snapshot) {
      const next = updateProjectText(addScriptToProject(snapshot, title, type), fountain, 0);
      await saveProjectToFile(next);
      commit(next);
      lastSaveTime.current = Date.now();
      lastEditTime.current = 0;
      isDirty.current = false;
      setStatus("Saved to file");
      setHeaderVisible(true);
      return;
    }
    const path = await pickSaveLocation(safeFileName(title, "actone"));
    if (!path) return;

    const next = updateProjectText(addScriptToProject(newProject(title, path, true), title, type), fountain, 0);
    next.bundle.scripts[0].name = title;

    await writeToPath(path, await projectBytes(next));
    recordRecentProject(next);
    lastSaveTime.current = Date.now();
    lastEditTime.current = 0;
    isDirty.current = false;
    setStatus("Saved to file");
    commit(next);
    setWelcome(false);
  }

  async function saveFile() {
    flushCanvas.current?.();
    const snapshot = currentProjectRef.current;
    if (!snapshot) return;
    await pendingSave.current;
    const path = await pickSaveLocation(safeFileName(snapshot.name, "actone"));
    if (!path) return;
    flushCanvas.current?.();
    const next = { ...currentProjectRef.current!, filePath: path };
    await saveProjectToFile(next);
    commit(next);
    isDirty.current = false;
    lastSaveTime.current = Date.now();
    setStatus("Saved to file");
    notify(".actone copy saved.");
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

  function persistActivityData(key: ActivityDataKey, value: string | ParkedItem[] | TaskItem[]) {
    const snapshot = currentProjectRef.current;
    if (!snapshot) return;
    isDirty.current = true;
    lastEditTime.current = Date.now();
    setStatus("Unsaved changes");
    commit(updateActivityData(snapshot, key, value));
  }

  function persistCharacterProfile(name: string, profile: CharacterProfile) {
    const snapshot = currentProjectRef.current;
    if (!snapshot) return;
    lastEditTime.current = Date.now();
    isDirty.current = true;
    setStatus("Unsaved changes");
    commit(updateCharacterProfile(snapshot, name, profile));
  }

  function persistProseImages(nextImages: ProseImageRegistry) {
    const snapshot = currentProjectRef.current;
    if (!snapshot) return;
    isDirty.current = true;
    lastEditTime.current = Date.now();
    setStatus("Unsaved changes");
    commit({
      ...snapshot,
      updatedAt: Date.now(),
      bundle: {
        ...snapshot.bundle,
        settings: { ...snapshot.bundle.settings, proseImages: nextImages },
      },
    });
  }

  async function exportPdf(settings: PdfSettings, fileName: string): Promise<boolean> {
    const snapshot = currentProjectRef.current;
    if (!snapshot) {
      return false;
    }

    await flush();
    const { screenplayPdf } = await import("./pdf/exportPdf");
    const script = snapshot.bundle.scripts[snapshot.activeScript];
    const source = script.type === "markdown" ? resolveProseImages(script.content, snapshot.bundle.settings) : script.content;
    const bytes = await screenplayPdf(source, settings, script.type === "markdown");

    const success = await writeDocument(
      safeFileName(fileName.replace(/\.pdf$/i, ""), "pdf"),
      bytes,
      "application/pdf"
    );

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
    return success;
  }

  function promptRename() {
    const currentName = currentProjectRef.current?.name;
    const initial = currentName && !/^\d+$/.test(currentName) ? currentName : "";
    setRenameDefaultName(initial);
    setPanel("rename");
  }

  async function saveProjectDetails(projectId: string, details: ProjectDetails): Promise<boolean> {
    if (pendingSave.current) await pendingSave.current;
    flushCanvas.current?.();
    const latest = currentProjectRef.current;
    if (!latest || latest.id !== projectId || !latest.filePath) return false;
    isDirty.current = true;
    lastEditTime.current = Date.now();
    commit({
      ...latest,
      bundle: {
        ...latest.bundle,
        settings: { ...latest.bundle.settings, ...details },
      },
    });
    const saved = await saveCurrentProject();
    if (saved) setRecent(await recentDrafts());
    return saved;
  }

  const commands: WriterCommand[] = [
    {
      id: "find",
      category: "Edit",
      label: "Find in screenplay",
      keywords: "search replace text match",
      run: () => { setDropdownAnchor(null); setFindOpen(true); },
    },
    {
      id: "xray",
      category: "View",
      label: "X-Ray analysis",
      keywords: "scenes characters cast dialogue action locations reading time profiles",
      run: () => { setDropdownAnchor(null); setPanel("xray"); },
    },
    {
      id: "new",
      category: "File",
      label: "New project",
      keywords: "create draft project",
      run: promptNewProject,
    },
    {
      id: "open",
      category: "File",
      label: "Open .actone",
      keywords: "file project",
      run: () => void perform(open),
    },
    {
      id: "importScreenplay",
      category: "File",
      label: "Import document",
      keywords: "md markdown prose pdf fountain fdx fadein final draft",
      run: () => void perform(importFile),
    },
    ...(project?.filePath ? [{
      id: "projectSettings",
      category: "File",
      label: "Project Settings",
      keywords: "genre logline cover image thumbnail photo",
      run: () => setPanel("projectSettings"),
    } satisfies WriterCommand] : []),
    {
      id: "save",
      category: "File",
      label: "Save",
      keywords: "save write disk",
      run: () => void perform(saveCurrentProject),
    },
    {
      id: "saveCopy",
      category: "File",
      label: "Save .actone copy",
      keywords: "download file save as copy",
      run: () => void perform(saveFile),
    },
    {
      id: "pdf",
      category: "File",
      label: "Export PDF",
      keywords: "print document",
      run: () => setPanel("pdf"),
    },
    {
      id: "screenplayExport",
      category: "File",
      label: "Export Screenplay",
      keywords: "fountain fdx fadein final draft file",
      run: () => setPanel("screenplayExport"),
    },
    {
      id: "rename",
      category: "File",
      label: "Rename screenplay",
      keywords: "title name",
      run: promptRename,
    },
    {
      id: "scripts",
      category: "Navigation",
      label: "Switch screenplay in project",
      keywords: "script episode files",
      run: () => setPanel("scripts"),
    },
    {
      id: "markup",
      category: "View",
      label: `${hideMarkup ? "Show" : "Hide"} Fountain markup`,
      keywords: "syntax formatting markers",
      run: () => updatePreferences({ hideMarkup: !hideMarkup }),
    },
    {
      id: "titlePage",
      category: "Format",
      label: "Edit Title Page",
      keywords: "title author credit source notes contact draft date metadata cover",
      run: () => setPanel("titlePage"),
    },
    {
      id: "structures",
      category: "Navigation",
      label: "Story Structures & Beat Sheets",
      keywords: "structure beat sheet template save the cat three act hero journey story circle",
      run: () => setPanel("structures"),
    },
    {
      id: "fixFormatting",
      category: "Format",
      label: "Fix Formatting",
      keywords: "format fix formatting clean spacing industry standard dialogue",
      run: () => {
        if (!viewRef.current) return;
        const fullText = viewRef.current.state.doc.toString();
        const report = fixFormatting(fullText);
        if (report.formattedText !== fullText) {
          viewRef.current.dispatch({
            changes: { from: 0, to: fullText.length, insert: report.formattedText },
          });
        }
        setFixFormattingReport(report);
      },
    },
    {
      id: "renumberScenes",
      category: "Format",
      label: "Renumber Scene Headings",
      keywords: "format scene numbers renumber headings auto",
      run: () => applyEditorTransform((text) => updateSceneNumbers(text, true)),
    },
    {
      id: "clearSceneNumbers",
      category: "Format",
      label: "Clear Scene Numbers",
      keywords: "format scene numbers clear remove headings",
      run: () => applyEditorTransform((text) => updateSceneNumbers(text, false)),
    },
    {
      id: "undo",
      category: "Edit",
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
      category: "Edit",
      label: "Redo",
      keywords: "edit",
      run: () => {
        if (viewRef.current) {
          redo(viewRef.current);
        }
      },
    },
  ];

  const activeDocument = project?.bundle.scripts[project.activeScript];
  const isProse = activeDocument?.type === "markdown";
  const isCanvas = activeDocument?.type === "canvas";
  const proseImages = useMemo(() => getProseImages(project?.bundle.settings), [project?.bundle.settings]);

  function applyEditorTransform(transform: (text: string) => string) {
    if (!viewRef.current) return;
    const fullText = viewRef.current.state.doc.toString();
    const nextText = transform(fullText);
    if (nextText !== fullText) {
      viewRef.current.dispatch({
        changes: { from: 0, to: fullText.length, insert: nextText },
      });
    }
  }

  function currentEditorProject() {
    const current = currentProjectRef.current;
    return current && current.id === project?.id
      && current.bundle.scripts[current.activeScript]?.fileName === activeDocument?.fileName
      ? current : null;
  }
  const canvasExcluded = new Set(["find", "xray", "pdf", "screenplayExport", "markup", "titlePage", "structures", "fixFormatting", "renumberScenes", "clearSceneNumbers", "undo", "redo"]);
  const proseExcluded = new Set(["find", "xray", "titlePage", "fixFormatting", "renumberScenes", "clearSceneNumbers", "screenplayExport"]);
  const visibleCommands = commands.filter((command) => {
    if (isCanvas) return !canvasExcluded.has(command.id);
    if (isProse) return !proseExcluded.has(command.id);
    return true;
  }).map((command) => {
    if (command.id === "markup" && isProse) {
      return { ...command, label: `${prosePreview ? "Show Markdown source" : "Show live preview"}`, run: () => setProsePreview((preview) => !preview) };
    }
    if ((isCanvas || isProse) && command.id === "rename") return { ...command, label: "Rename document" };
    if ((isCanvas || isProse) && command.id === "scripts") return { ...command, label: "Switch document in project" };
    return command;
  });
  if (isCanvas) visibleCommands.push(
    {
      id: "exportCanvasImage", category: "File", label: "Save as image", keywords: "png svg drawing export canvas",
      run: () => window.dispatchEvent(new Event("actone:canvas-export-image")),
    },
    {
      id: "resetCanvas", category: "Edit", label: "Reset the canvas", keywords: "clear reset erase canvas drawing",
      run: () => window.dispatchEvent(new Event("actone:canvas-reset")),
    },
  );
  if (isProse) {
    visibleCommands.push(
      {
        id: "insertImage",
        category: "Format",
        label: "Insert Image...",
        keywords: "image photo picture import prose",
        run: () => proseImagePickerRef.current?.(),
      },
      {
        id: "insertTable",
        category: "Format",
        label: "Insert Table",
        keywords: "table grid rows columns prose",
        run: () => setProseTableOpen(true),
      },
      {
        id: "exportMarkdown",
        category: "File",
        label: "Export Markdown",
        keywords: "md prose save",
        run: () => void perform(async () => {
          await flush();
          const snapshot = currentProjectRef.current;
          const script = snapshot?.bundle.scripts[snapshot.activeScript];
          if (script) await writeDocument(safeFileName(script.name, "md"), new TextEncoder().encode(script.content), "text/markdown");
        }),
      },
    );
  }
  const displayName = getDocumentPillTitle(project);
  const navigatorKey = project ? `${project.id}:${project.activeScript}` : "";
  let navigatorSession = navigatorSessions.current.get(navigatorKey);
  if (project && !navigatorSession) {
    navigatorSession = createNavigatorSession();
    navigatorSessions.current.set(navigatorKey, navigatorSession);
  }
  const closeNavigator = () => {
    setPanel(null);
    setHeaderVisible(true);
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('button[aria-label="Activity Buttons"]')?.focus({ preventScroll: true }));
  };

  return (
    <>
      <div className="app-surface" inert={panel !== null || busy}>
        {welcome || !project ? (
          <WelcomeScreen
            recent={recent}
            onNew={promptNewProject}
            onOpen={() => void perform(open)}
            onImport={() => void perform(importFile)}
            onTemplates={() => setPanel("structures")}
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
        ) : project.bundle.scripts.length === 0 ? (
          <main className="writer">
            <EditorButtons onBack={() => void handleBackToWelcome()} onOpenSettings={() => setPanel("settings")} />
            <ProjectLandingPad
              projectName={project.name}
              onCreateCanvas={() => void perform(async () => {
                const snapshot = currentProjectRef.current;
                if (!snapshot || snapshot.bundle.scripts.length) return;
                const next = addScriptToProject(snapshot, "Canvas", "canvas");
                await saveProjectToFile(next);
                commit(next);
                setHeaderVisible(true);
                setStatus("Saved to file");
              })}
              onCreateProse={() => void perform(async () => {
                const snapshot = currentProjectRef.current;
                if (!snapshot || snapshot.bundle.scripts.length) return;
                const next = addScriptToProject(snapshot, "Prose", "markdown");
                await saveProjectToFile(next); commit(next); setHeaderVisible(true);
              })}
              onCreateScript={() => void perform(async () => {
                const snapshot = currentProjectRef.current;
                if (!snapshot || snapshot.bundle.scripts.length !== 0) return;
                const next = addScriptToProject(snapshot, "Screenplay");
                await saveProjectToFile(next);
                commit(next);
                setHeaderVisible(true);
                setStatus("Saved to file");
              })}
              onImport={() => void perform(importFile)}
            />
            <ActionDock
              displayName={project.name.endsWith(".actone") ? project.name : `${project.name}.actone`}
              isSaving={status === "Saving..."}
              commands={commands.filter((command) => ["new", "open", "importScreenplay", "save", "saveCopy", "projectSettings"].includes(command.id))}
              onOpenDocumentMenu={(el) => setDropdownAnchor((current) => (current ? null : el))}
              onCloseOverlays={() => setDropdownAnchor(null)}
            />
          </main>
        ) : (
          <main className={`${isCanvas ? "writer canvas-writer" : "writer"}${keyboardVisible ? " keyboard-open" : ""}`}>
            <EditorButtons
              onOpenSettings={() => setPanel("settings")}
              onBack={() => void handleBackToWelcome()}
              visible={headerVisible}
            />

            {!isProse && !isCanvas && <PageNumberPill project={project} preferences={preferences} editor={paginationEditor} dimmed={!headerVisible} />}

            {isCanvas && activeDocument ? (
              <Suspense fallback={<p className="mobile-canvas-status" role="status">Opening canvas&hellip;</p>}>
                <CanvasEditor key={`${project.id}:${activeDocument.fileName}`}
                  title={activeDocument.name} source={activeDocument.content} onSave={() => void saveCurrentProject()}
                  onSelectionActionsChange={setCanvasDockActions}
                  onPendingChange={(pending) => {
                    if (currentEditorProject()) flushCanvas.current = pending;
                  }}
                  onChange={(content) => {
                    const current = currentEditorProject();
                    if (!current || current.bundle.scripts[current.activeScript].content === content) return;
                    isDirty.current = true;
                    lastEditTime.current = Date.now();
                    setStatus("Unsaved changes");
                    commit(updateProjectText(current, content, 0));
                  }} />
              </Suspense>
            ) : <ScreenplayEditor
              onViewReady={setPaginationEditor}
              prose={isProse}
              proseImages={proseImages}
              sessionKey={`${project.id}:${project.bundle.scripts[project.activeScript].fileName}`}
              initialText={project.bundle.scripts[project.activeScript].content}
              initialCursor={project.cursor}
              viewRef={viewRef}
              hideMarkup={isProse ? prosePreview : hideMarkup}
              preferences={preferences}
              initialParking={readParking(project)}
              onParkingChange={(items) => persistActivityData("parking", items)}
              onChange={(text, cursor) => {
                const current = currentEditorProject();
                if (!current) return;
                setHeaderVisible(false);
                lastEditTime.current = Date.now();
                isDirty.current = true;
                setStatus("Unsaved changes");
                commit(updateProjectText(current, text, cursor));
              }}
              onCursorChange={(cursor) => {
                const current = currentEditorProject();
                if (current) currentProjectRef.current = { ...current, cursor };
              }}
              onUserScroll={() => {
                setHeaderVisible(true);
              }}
              onEditorFocus={() => {
                setHeaderVisible(false);
              }}
            />}

            <ActionDock
              content={findOpen && paginationEditor && panel === null ? <FindReplaceControls
                key={`${project.id}:${project.activeScript}`}
                editor={paginationEditor}
                keyboardVisible={keyboardVisible}
                onClose={() => { setFindOpen(false); setHeaderVisible(true); }}
              /> : undefined}
              leftContent={isCanvas && canvasDockActions ? (
                <div className="canvas-dock-left">
                  <DockButton label="Undo" icon="undo" disabled={!canvasDockActions.canUndo}
                    onClick={canvasDockActions.undo} />
                  <DockButton label="Redo" icon="redo" disabled={!canvasDockActions.canRedo}
                    onClick={canvasDockActions.redo} />
                </div>
              ) : undefined}
              middleContent={isCanvas && canvasDockActions?.showShapeActions ? (
                <div className="canvas-dock-actions">
                  <DockButton label="Shape properties" icon="palette" aria-pressed={canvasDockActions.menuOpen}
                    onClick={canvasDockActions.togglePalette} />
                  <DockButton label="Duplicate selection" icon="copy" disabled={!canvasDockActions.hasSelection}
                    onClick={canvasDockActions.duplicate} />
                  <DockButton label="Delete selection" icon="trash" disabled={!canvasDockActions.hasSelection}
                    onClick={canvasDockActions.remove} />
                </div>
              ) : undefined}
              displayName={displayName}
              isSaving={status === "Saving..."}
              visible={headerVisible}
              showActivityButtons={!isCanvas}
              commands={visibleCommands}
              onOpenNavigator={isCanvas ? undefined : () => setPanel("navigator")}
              onOpenMarkers={isProse || isCanvas ? undefined : () => setPanel("markers")}
              onOpenNotepad={isCanvas ? undefined : () => setPanel("notepad")}
              onOpenParking={isCanvas ? undefined : () => setPanel("parking")}
              onOpenTasks={isCanvas ? undefined : () => setPanel("tasks")}
              onInsertTable={isProse ? () => setProseTableOpen(true) : undefined}
              onInsertImage={isProse ? () => proseImagePickerRef.current?.() : undefined}
              onOpenDocumentMenu={(el) => setDropdownAnchor((current) => (current ? null : el))}
              onCloseOverlays={() => setDropdownAnchor(null)}
            />
          </main>
        )}
      </div>

      {panel === "titlePage" && project && viewRef.current && <TitlePageEditorPage
        key={`${project.id}:${project.activeScript}`}
        editor={viewRef.current}
        onClose={() => {
          setPanel(null);
          setHeaderVisible(true);
          requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('button[aria-label="Open command palette"]')?.focus({ preventScroll: true }));
        }}
      />}

      {panel === "projectSettings" && project?.filePath && <ProjectSettingsDialog
        key={project.id}
        name={project.name}
        path={project.filePath}
        initial={readProjectDetails(project.bundle.settings, recent.find(item => item.filePath === project.filePath)?.thumbnailSrc)}
        onClose={() => setPanel(null)}
        onSave={(details) => saveProjectDetails(project.id, details)}
      />}
      {panel === "settings" && <SettingsPage preferences={preferences} onChange={updatePreferences} onClose={() => {
        setPanel(null);
        setHeaderVisible(true);
        requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('button[aria-label="Settings"]')?.focus({ preventScroll: true }));
      }} />}

      {(panel === "markers" || panel === "notepad" || panel === "parking" || panel === "tasks") && project && viewRef.current && <ActivityPages
        key={`${project.id}:${project.activeScript}:${panel}`}
        page={panel}
        title={project.bundle.scripts[project.activeScript].name || project.name}
        source={project.bundle.scripts[project.activeScript].content}
        notepad={readNotepad(project)}
        parking={readParking(project)}
        tasks={readTasks(project)}
        onTasksChange={(tasks) => persistActivityData("todos", tasks)}
        editor={viewRef.current}
        saveStatus={status}
        onNotepadChange={(text) => persistActivityData("notepad", text)}
        onNavigate={(line) => {
          const view = viewRef.current;
          if (!view || view.composing) return;
          const target = view.state.doc.line(Math.min(Math.max(1, line + 1), view.state.doc.lines)).from;
          view.dispatch({ selection: { anchor: target }, effects: EditorView.scrollIntoView(target, { y: "center" }) });
          setPanel(null);
          setHeaderVisible(true);
        }}
        onClose={() => { closeNavigator(); void flush().catch(report); }}
      />}

      {panel === "navigator" && project && navigatorSession && viewRef.current && <SceneNavigatorPage
        key={navigatorKey}
        title={project.bundle.scripts[project.activeScript].name || project.name}
        source={project.bundle.scripts[project.activeScript].content}
        editor={viewRef.current}
        session={navigatorSession}
        prose={project.bundle.scripts[project.activeScript].type === "markdown"}
        onClose={closeNavigator}
        onNavigate={(line) => {
          const view = viewRef.current;
          if (!view || view.composing) return;
          const target = view.state.doc.line(Math.min(Math.max(1, line + 1), view.state.doc.lines)).from;
          view.dispatch({ selection: { anchor: target }, effects: EditorView.scrollIntoView(target, { y: "center" }) });
          setPanel(null);
                  }}
      />}

      {panel === "xray" && project && <XrayPage
        key={`${project.id}:${project.activeScript}`}
        title={project.bundle.scripts[project.activeScript].name || project.name}
        source={project.bundle.scripts[project.activeScript].content}
        project={project}
        onClose={() => { setPanel(null); setHeaderVisible(true); void flush().catch(report); }}
        onSaveProfile={persistCharacterProfile}
        onNavigate={(line) => {
          const view = viewRef.current;
          if (!view || view.composing) return;
          const target = view.state.doc.line(Math.min(Math.max(1, line + 1), view.state.doc.lines)).from;
          view.dispatch({ selection: { anchor: target }, effects: EditorView.scrollIntoView(target, { y: "center" }) });
          setPanel(null);
          setHeaderVisible(true);
        }}
      />}

      {panel === "pdf" && project && <PdfExportPage
        key={`${project.id}:${project.activeScript}`}
        prose={isProse}
        title={project.bundle.scripts[project.activeScript].name || project.name}
        source={isProse ? resolveProseImages(project.bundle.scripts[project.activeScript].content, project.bundle.settings) : project.bundle.scripts[project.activeScript].content}
        initialSettings={pdfSettingsFromProject(project.bundle.settings)}
        onSettingsChange={persistPdfSettings}
        onClose={() => setPanel(null)}
        onExport={exportPdf}
      />}

      {isProse && (
        <ProseMediaModals
          viewRef={viewRef}
          prose={isProse}
          images={proseImages}
          onUpdateImages={persistProseImages}
          tableOpen={proseTableOpen}
          onCloseTable={() => setProseTableOpen(false)}
          imagePickerRef={proseImagePickerRef}
          onNotify={notify}
        />
      )}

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
          flushCanvas.current?.();
          if (currentProjectRef.current) {
            commit({
              ...currentProjectRef.current,
              activeScript: scriptIndex,
              cursor: 0,
            });
          }
          setDropdownAnchor(null);
        }}
        onManageDocument={async (action) => {
          await flush();
          const snapshot = currentProjectRef.current;
          if (!snapshot) return;
          const next = manageDocument(snapshot, action);
          await saveProjectToFile(next);
          navigatorSessions.current.clear();
          commit(next);
          isDirty.current = false;
          lastSaveTime.current = Date.now();
          setStatus("Saved to file");
          setHeaderVisible(true);
        }}
        onAddScript={(name, type) => {
          flushCanvas.current?.();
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
          Working...
        </div>
      )}

      <ToastNotification
        message={message}
        download={download}
        onClose={() => setMessage("")}
      />

      <FixFormattingSheet
        open={Boolean(fixFormattingReport)}
        report={fixFormattingReport}
        onClose={() => setFixFormattingReport(null)}
      />

      <StructureTemplatesSheet
        open={panel === "structures"}
        onClose={() => setPanel(null)}
        hasOpenProject={!welcome && Boolean(project && project.bundle.scripts.length > 0)}
        onInsertAtCursor={(templateText) => {
          const view = viewRef.current;
          if (view) {
            const { from, to } = view.state.selection.main;
            const insert = `\n\n${templateText}\n`;
            view.dispatch({
              changes: { from, to, insert },
              selection: { anchor: from + insert.length },
            });
            view.focus();
          }
        }}
        onAppendToEnd={(templateText) => {
          const view = viewRef.current;
          if (view) {
            const docLength = view.state.doc.length;
            const docStr = view.state.doc.toString();
            const prefix = docStr.trim() ? "\n\n" : "";
            const insert = `${prefix}${templateText}\n`;
            view.dispatch({
              changes: { from: docLength, insert },
              selection: { anchor: docLength + insert.length },
            });
          }
        }}
        onOverwrite={(templateText) => {
          const view = viewRef.current;
          if (view) {
            const docLength = view.state.doc.length;
            view.dispatch({
              changes: { from: 0, to: docLength, insert: templateText },
              selection: { anchor: 0 },
            });
          }
        }}
        onCreateNewScript={(scriptName, templateText) => {
          if (currentProjectRef.current && currentProjectRef.current.bundle.scripts.length > 0) {
            isDirty.current = true;
            const withScript = addScriptToProject(currentProjectRef.current, scriptName, "fountain");
            const newIndex = withScript.bundle.scripts.length - 1;
            const updated = updateProjectText(
              { ...withScript, activeScript: newIndex },
              templateText,
              0
            );
            commit(updated);
            void saveCurrentProject();
          } else {
            void perform(async () => {
              const projectTitle = scriptName;
              const safeBase = safeFileName(projectTitle, "actone");
              const chosenPath = await pickSaveLocation(safeBase);
              if (!chosenPath) return;
              const brandNew = newProject(projectTitle, chosenPath, false);
              const withTemplate = updateProjectText(brandNew, templateText, 0);
              await writeToPath(chosenPath, await projectBytes(withTemplate));
              recordRecentProject(withTemplate);
              lastSaveTime.current = Date.now();
              lastEditTime.current = 0;
              isDirty.current = false;
              setStatus("Saved to file");
              commit(withTemplate);
              setWelcome(false);
            });
          }
        }}
      />
    </>
  );
}
