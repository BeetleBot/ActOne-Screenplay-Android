import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CaptureUpdateAction, Excalidraw, exportToBlob, exportToClipboard, exportToSvg, getSceneVersion, loadFromBlob, newElementWith, serializeAsJSON } from "@excalidraw/excalidraw";
import type { BinaryFileData, ExcalidrawImperativeAPI, ExcalidrawInitialDataState, ExcalidrawProps } from "@excalidraw/excalidraw/types";
import { createPortal } from "react-dom";
import { Sheet } from "../../components/Sheet";
import { ToggleSwitch } from "../../components/ToggleSwitch";
import { SelectField } from "../../components/SelectField";
import { safeFileName } from "../../document/project";
import { writeDocument } from "../../platform/files";
import { useAppearance } from "../../theme/AppearanceProvider";

declare global {
  interface Window {
    EXCALIDRAW_ASSET_PATH?: string;
  }
}

export interface CanvasDockActions {
  showShapeActions: boolean;
  hasSelection: boolean;
  menuOpen: boolean;
  canUndo: boolean;
  canRedo: boolean;
  togglePalette: () => void;
  duplicate: () => void;
  remove: () => void;
  undo: () => void;
  redo: () => void;
}

interface CanvasEditorProps {
  title: string;
  source: string;
  onChange: (source: string) => void;
  onPendingChange: (flush: (() => void) | null) => void;
  onSelectionActionsChange?: (actions: CanvasDockActions | null) => void;
  onSave?: () => void;
}

type Scene = Parameters<NonNullable<ExcalidrawProps["onChange"]>>;

export function CanvasEditor({ title, source, onChange, onPendingChange, onSelectionActionsChange, onSave }: CanvasEditorProps) {
  const { resolvedMode } = useAppearance();
  const [initial, setInitial] = useState<ExcalidrawInitialDataState>();
  const [error, setError] = useState(false);
  const [images, setImages] = useState<BinaryFileData[]>([]);
  const [exportOpen, setExportOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const api = useRef<ExcalidrawImperativeAPI>(null);
  const canvasHost = useRef<HTMLElement>(null);
  const seenImages = useRef(new Set<string>());
  const replacements = useRef(new Map<BinaryFileData["id"], BinaryFileData["id"]>());
  const original = useRef(source);
  const callbacks = useRef({ onChange, onPendingChange, onSelectionActionsChange });
  callbacks.current = { onChange, onPendingChange, onSelectionActionsChange };
  const dockKey = useRef("");
  const scene = useRef<Scene>(undefined);
  const version = useRef<number>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    let cancelled = false;
    void loadFromBlob(new Blob([original.current], { type: "application/json" }), null, null).then(
      (data) => {
        if (cancelled) return;
        seenImages.current = new Set(Object.keys(data.files ?? {}));
        setInitial({ ...data, scrollToContent: true });
      },
      () => { if (!cancelled) setError(true); },
    );
    return () => {
      cancelled = true;
      clearTimeout(timer.current);
      callbacks.current.onPendingChange(null);
      callbacks.current.onSelectionActionsChange?.(null);
    };
  }, []);

  useEffect(() => {
    const host = canvasHost.current;
    if (!host) return;
    const findTextEditor = () => host.querySelector<HTMLTextAreaElement>("textarea.excalidraw-wysiwyg");
    let editorBeforeTouch: HTMLTextAreaElement | null = null;
    const capture = () => { editorBeforeTouch = findTextEditor(); };
    const resetViewportScroll = () => {
      host.scrollTop = 0;
      host.scrollLeft = 0;
      if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
    };
    const syncEditedShape = () => {
      resetViewportScroll();
      if (api.current) panEditedElementIntoView(api.current, host.clientHeight);
    };
    const focusNewEditor = (event: TouchEvent) => {
      if (!(event.target instanceof HTMLCanvasElement) || event.touches.length !== 1) return;
      const editor = findTextEditor();
      if (!editor || editor === editorBeforeTouch) return;

      // Excalidraw opens its editor during the second touchstart. Suppress the
      // follow-up mouse events that can move focus back to the canvas.
      event.preventDefault();
      editor.focus({ preventScroll: true });
      requestAnimationFrame(syncEditedShape);
    };
    let lastHeight = host.clientHeight;
    const onResize = () => {
      if (host.clientHeight === lastHeight) return;
      lastHeight = host.clientHeight;
      syncEditedShape();
    };
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(onResize);
    observer?.observe(host);
    window.visualViewport?.addEventListener("resize", onResize);
    host.addEventListener("touchstart", capture, { capture: true, passive: true });
    host.addEventListener("touchstart", focusNewEditor, { passive: false });
    return () => {
      observer?.disconnect();
      window.visualViewport?.removeEventListener("resize", onResize);
      host.removeEventListener("touchstart", capture, true);
      host.removeEventListener("touchstart", focusNewEditor);
    };
  }, []);

  function clickToolbarAction(selector: string) {
    canvasHost.current?.querySelector<HTMLButtonElement>(`.App-bottom-bar footer.App-toolbar ${selector}`)?.click();
  }

  function syncDockActions(state: Scene[1]) {
    const onActions = callbacks.current.onSelectionActionsChange;
    if (!onActions) return;
    const hasSelection = Object.values(state.selectedElementIds).some(Boolean);
    const isDrawingTool = !["selection", "hand", "eraser", "laser"].includes(state.activeTool.type);
    const menuOpen = state.openMenu === "shape";
    const showShapeActions = hasSelection || isDrawingTool || menuOpen;
    const undoBtn = canvasHost.current?.querySelector<HTMLButtonElement>('.App-bottom-bar footer.App-toolbar [aria-label="Undo"]');
    const redoBtn = canvasHost.current?.querySelector<HTMLButtonElement>('.App-bottom-bar footer.App-toolbar [aria-label="Redo"]');
    const canUndo = Boolean(undoBtn && !undoBtn.disabled);
    const canRedo = Boolean(redoBtn && !redoBtn.disabled);
    const key = `${showShapeActions}:${hasSelection}:${menuOpen}:${canUndo}:${canRedo}`;
    if (key === dockKey.current) return;
    dockKey.current = key;
    onActions({
      showShapeActions,
      hasSelection,
      menuOpen,
      canUndo,
      canRedo,
      togglePalette: () => {
        const editor = api.current;
        if (!editor) return;
        const current = editor.getAppState().openMenu;
        editor.updateScene({
          appState: { openMenu: current === "shape" ? null : "shape" },
          captureUpdate: CaptureUpdateAction.NEVER,
        });
      },
      duplicate: () => clickToolbarAction('[aria-label*="Duplicate"]'),
      remove: () => {
        const button = canvasHost.current?.querySelector<HTMLButtonElement>('.App-bottom-bar footer.App-toolbar [aria-label*="Delete"]');
        if (button) {
          button.click();
          return;
        }
        const editor = api.current;
        if (!editor) return;
        const selected = editor.getAppState().selectedElementIds;
        editor.updateScene({
          elements: editor.getSceneElements().map((element) =>
            selected[element.id] ? newElementWith(element, { isDeleted: true }) : element),
          appState: { selectedElementIds: {} },
        });
      },
      undo: () => clickToolbarAction('[aria-label="Undo"]'),
      redo: () => clickToolbarAction('[aria-label="Redo"]'),
    });
  }

  function flush() {
    clearTimeout(timer.current);
    if (!scene.current) return;
    const [elements, state, files] = scene.current;
    callbacks.current.onPendingChange(null);
    callbacks.current.onChange(serializeAsJSON(elements, state, files, "local"));
  }

  const update: NonNullable<ExcalidrawProps["onChange"]> = (elements, state, files) => {
    if (api.current && elements.some((element) =>
      element.type === "image" && element.fileId && replacements.current.has(element.fileId))) {
      api.current.updateScene({
        elements: elements.map((element) => {
          const fileId = element.type === "image" && element.fileId && replacements.current.get(element.fileId);
          return fileId && element.type === "image" ? newElementWith(element, { fileId }) : element;
        }),
        captureUpdate: CaptureUpdateAction.NEVER,
      });
      return;
    }

    const added: BinaryFileData[] = [];
    for (const element of elements) {
      if (element.type !== "image" || element.isDeleted || !element.fileId || seenImages.current.has(element.fileId)) continue;
      const file = files[element.fileId];
      if (!file) continue;
      seenImages.current.add(file.id);
      if (scene.current && /^image\/(png|jpeg|webp)$/.test(file.mimeType)) added.push(file);
    }
    if (added.length) setImages((current) => [...current, ...added]);
    const nextVersion = getSceneVersion(elements);
    const previous = scene.current;
    const changed = previous && (
      nextVersion !== version.current || files !== previous[2]
      || state.viewBackgroundColor !== previous[1].viewBackgroundColor
      || state.gridSize !== previous[1].gridSize || state.gridStep !== previous[1].gridStep
      || state.gridModeEnabled !== previous[1].gridModeEnabled
    );
    version.current = nextVersion;
    scene.current = [elements, state, files];
    syncDockActions(state);
    if (!changed) return;
    clearTimeout(timer.current);
    callbacks.current.onPendingChange(flush);
    timer.current = setTimeout(flush, 200);
  };

  function acceptImage(file: BinaryFileData, data: string) {
    const editor = api.current;
    if (editor && data !== file.dataURL) {
      const id = crypto.randomUUID() as BinaryFileData["id"];
      const mimeType = data.startsWith("data:image/jpeg;") ? "image/jpeg"
        : data.startsWith("data:image/png;") ? "image/png" : "image/webp";
      seenImages.current.add(id);
      replacements.current.set(file.id, id);
      editor.addFiles([{ ...file, id, mimeType, dataURL: data as BinaryFileData["dataURL"], created: Date.now() }]);
      editor.updateScene({
        elements: editor.getSceneElements().map((element) => element.type === "image" && element.fileId === file.id
          ? newElementWith(element, { fileId: id }) : element),
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    }
    setImages((current) => current.slice(1));
  }

  const openExport = useCallback(() => {
    if (!api.current) return;
    setExportOpen(true);
  }, []);

  const openReset = useCallback(() => {
    if (!api.current) return;
    setResetOpen(true);
  }, []);

  useEffect(() => {
    window.addEventListener("actone:canvas-export-image", openExport);
    window.addEventListener("actone:canvas-reset", openReset);
    return () => {
      window.removeEventListener("actone:canvas-export-image", openExport);
      window.removeEventListener("actone:canvas-reset", openReset);
    };
  }, [openExport, openReset]);

  return <section ref={canvasHost} className="mobile-canvas" aria-label={title + " canvas"} onKeyDownCapture={(event) => {
    if (!(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key === "s" || key === "p") {
      event.preventDefault();
      event.stopPropagation();
      if (key === "s") { flush(); onSave?.(); }
      else openExport();
    }
  }}>
    {error ? <p className="mobile-canvas-status" role="alert">This canvas could not be opened. Its original contents have been preserved.</p>
      : initial ? <Excalidraw initialData={initial} onChange={update} name={title} theme={resolvedMode}
        excalidrawAPI={(editor) => { api.current = editor; }}
        aiEnabled={false} validateEmbeddable={() => false} handleKeyboardGlobally={false}
        UIOptions={{ canvasActions: { loadScene: false, saveToActiveFile: false, export: false, saveAsImage: false, toggleTheme: false } }} />
      : <p className="mobile-canvas-status" role="status">Opening canvas&hellip;</p>}
    {images[0] && createPortal(<CanvasImageSheet key={images[0].id} file={images[0]}
      onKeep={() => setImages((current) => current.slice(1))} onAccept={acceptImage} />, document.body)}
    {exportOpen && api.current && createPortal(<CanvasExportSheet title={title} editor={api.current}
      onClose={() => setExportOpen(false)} />, document.body)}
    {resetOpen && api.current && createPortal(<Sheet label="Reset canvas" onClose={() => setResetOpen(false)}>
      <div className="dialog-form">
        <h2 className="dialog-title">Reset the canvas?</h2>
        <p className="canvas-sheet-note">This clears everything on this canvas. You can undo right after if needed.</p>
        <div className="dialog-actions">
          <button type="button" className="dialog-btn-cancel" onClick={() => setResetOpen(false)}>Cancel</button>
          <button type="button" className="dialog-btn-submit" onClick={() => {
            api.current?.resetScene();
            setResetOpen(false);
          }}>Reset the canvas</button>
        </div>
      </div>
    </Sheet>, document.body)}
  </section>;
}

/** Pans Excalidraw vertically so an active text editor and its container stay inside the visible canvas. */
export function panEditedElementIntoView(editor: ExcalidrawImperativeAPI, viewportHeight: number): void {
  if (viewportHeight <= 0) return;
  const appState = editor.getAppState();
  const editing = appState.editingTextElement;
  if (!editing) return;

  const elements = editor.getSceneElements();
  const containerId = editing.type === "text" ? editing.containerId : null;
  const target = (containerId
    ? elements.find((element) => element.id === containerId && !element.isDeleted)
    : undefined) ?? editing;

  const zoom = appState.zoom.value || 1;
  const minTop = Math.min(60, viewportHeight * 0.2);
  const maxBottom = Math.max(minTop + 20, viewportHeight - Math.min(76, viewportHeight * 0.25));
  const screenTop = (target.y + appState.scrollY) * zoom;
  const screenBottom = (target.y + target.height + appState.scrollY) * zoom;
  if (screenTop >= minTop && screenBottom <= maxBottom) return;

  let nextScrollY = appState.scrollY;
  if (target.height * zoom <= maxBottom - minTop) {
    if (screenBottom > maxBottom) nextScrollY = appState.scrollY - (screenBottom - maxBottom) / zoom;
    else if (screenTop < minTop) nextScrollY = appState.scrollY + (minTop - screenTop) / zoom;
  } else {
    const viewCenterY = (minTop + maxBottom) / 2;
    nextScrollY = viewCenterY / zoom - (editing.y + editing.height / 2);
  }

  if (Math.abs(nextScrollY - appState.scrollY) > 0.5) {
    editor.updateScene({ appState: { scrollY: nextScrollY }, captureUpdate: CaptureUpdateAction.NEVER });
  }
}

async function optimizeImage(url: string): Promise<string> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const scale = Math.min(1, 2400 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image optimization is unavailable.");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const result = canvas.toDataURL(url.startsWith("data:image/jpeg;") ? "image/jpeg" : "image/webp", 0.85);
  return scale < 1 || result.length < url.length ? result : url;
}

interface CanvasImageSheetProps {
  file: BinaryFileData;
  onKeep: () => void;
  onAccept: (file: BinaryFileData, data: string) => void;
}

function CanvasImageSheet({ file, onKeep, onAccept }: CanvasImageSheetProps) {
  const [optimized, setOptimized] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const size = (url: string) => Math.ceil((url.split(",")[1]?.length ?? 0) * 3 / 4096);
  const close = () => { if (!busy) onKeep(); };
  async function optimize() {
    setBusy(true);
    setError("");
    try { setOptimized(await optimizeImage(file.dataURL)); }
    catch { setError("Could not optimize this image. You can keep the original."); }
    finally { setBusy(false); }
  }

  return <Sheet label="Canvas image" onClose={close}>
    <div className="dialog-form">
      <h2 className="dialog-title">Canvas image</h2>
      <img className="canvas-sheet-preview" src={optimized || file.dataURL} alt="Inserted canvas image" />
      <p className="canvas-sheet-note">Optimize a copy to fit within 2400 pixels. The original file stays untouched.</p>
      <p className="canvas-sheet-note">Original: {size(file.dataURL)} KB{optimized && ` · Optimized: ${size(optimized)} KB`}</p>
      {error && <p className="canvas-sheet-error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" className="dialog-btn-cancel" disabled={busy} onClick={close}>Keep original</button>
        <button type="button" className="dialog-btn-submit" disabled={busy}
          onClick={() => optimized ? onAccept(file, optimized) : void optimize()}>
          {busy ? "Optimizing…" : optimized ? "Use optimized" : "Optimize image"}
        </button>
      </div>
    </div>
  </Sheet>;
}

interface CanvasExportSheetProps {
  title: string;
  editor: ExcalidrawImperativeAPI;
  onClose: () => void;
}

function CanvasExportSheet({ title, editor, onClose }: CanvasExportSheetProps) {
  const [state] = useState(() => editor.getAppState());
  const [background, setBackground] = useState(state.exportBackground);
  const [dark, setDark] = useState(state.exportWithDarkMode);
  const [embed, setEmbed] = useState(state.exportEmbedScene);
  const [scale, setScale] = useState(String(state.exportScale || 1));
  const [selection, setSelection] = useState(Object.values(state.selectedElementIds).some(Boolean));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hasSelection = Object.values(state.selectedElementIds).some(Boolean);
  const [previewUrl, setPreviewUrl] = useState("");
  const options = useMemo(() => ({
    elements: editor.getSceneElements().filter((element) => !selection || !hasSelection
      || state.selectedElementIds[element.id]
      || (element.type === "text" && element.containerId && state.selectedElementIds[element.containerId])
      || (element.frameId && state.selectedElementIds[element.frameId])),
    files: editor.getFiles(),
    appState: { ...state, exportBackground: background, exportWithDarkMode: dark, exportEmbedScene: embed, exportScale: Number(scale) },
  }), [editor, selection, hasSelection, state, background, dark, embed, scale]);
  const close = () => { if (!busy) onClose(); };

  useEffect(() => {
    let url = "";
    let cancelled = false;
    if (options.elements.length && typeof URL.createObjectURL === "function") {
      void exportToBlob({ ...options, mimeType: "image/png", maxWidthOrHeight: 320,
        appState: { ...options.appState, exportEmbedScene: false, exportScale: 1 } }).then((blob: Blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      }).catch(() => { if (!cancelled) setPreviewUrl(""); });
    }
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [options]);

  async function save(format: "png" | "svg" | "clipboard") {
    setBusy(true);
    setError("");
    try {
      if (format === "clipboard") {
        await exportToClipboard({ ...options, type: "png" });
        onClose();
        return;
      }
      const mime = format === "png" ? "image/png" : "image/svg+xml";
      const bytes = format === "png"
        ? new Uint8Array(await (await exportToBlob({ ...options, mimeType: mime })).arrayBuffer())
        : new TextEncoder().encode((await exportToSvg(options)).outerHTML);
      if (await writeDocument(safeFileName(title, format), bytes, mime)) onClose();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The Canvas image could not be exported.");
    } finally {
      setBusy(false);
    }
  }

  return <Sheet label="Export Canvas image" onClose={close}>
    <div className="dialog-form">
      <h2 className="dialog-title">Export Canvas image</h2>
      {previewUrl && <img className="canvas-sheet-preview" src={previewUrl} alt="Canvas export preview" />}
      {!options.elements.length && <p className="canvas-sheet-note">Add something to the canvas before exporting.</p>}
      <label className="canvas-export-option">Background<ToggleSwitch label="Background" checked={background} disabled={busy} onChange={setBackground} /></label>
      <label className="canvas-export-option">Dark mode<ToggleSwitch label="Dark mode" checked={dark} disabled={busy} onChange={setDark} /></label>
      <label className="canvas-export-option">Embed scene<ToggleSwitch label="Embed scene" checked={embed} disabled={busy} onChange={setEmbed} /></label>
      {hasSelection && <label className="canvas-export-option">Only selected elements<ToggleSwitch label="Only selected elements"
        checked={selection} disabled={busy} onChange={setSelection} /></label>}
      <SelectField id="canvas-export-scale" label="PNG scale" value={scale} disabled={busy}
        options={[1, 2, 3].map((value) => ({ value: String(value), label: `${value}×` }))} onChange={setScale} />
      {error && <p className="canvas-sheet-error" role="alert">{error}</p>}
      <div className="dialog-actions canvas-export-actions">
        <button type="button" className="dialog-btn-cancel" disabled={busy || !options.elements.length} onClick={() => void save("clipboard")}>Copy PNG</button>
        <button type="button" className="dialog-btn-submit" disabled={busy || !options.elements.length} onClick={() => void save("png")}>Save PNG</button>
        <button type="button" className="dialog-btn-submit" disabled={busy || !options.elements.length} onClick={() => void save("svg")}>Save SVG</button>
      </div>
    </div>
  </Sheet>;
}
