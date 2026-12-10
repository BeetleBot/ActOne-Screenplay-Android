import { useEffect, useRef, useState, type FormEvent, type MutableRefObject } from "react";
import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { Sheet } from "../../components/Sheet";
import {
  imageDescription,
  nextProseImageName,
  optimizeProseImage,
  readProseImage,
  type ProseImageRegistry,
} from "../../utils/proseAssets";

interface PendingImage {
  original: string;
  optimized?: string;
  name: string;
  state: EditorState;
  from: number;
  to: number;
}

export interface ProseMediaModalsProps {
  viewRef: MutableRefObject<EditorView | null>;
  prose: boolean;
  images: ProseImageRegistry;
  onUpdateImages: (next: ProseImageRegistry) => void;
  tableOpen: boolean;
  onCloseTable: () => void;
  imagePickerRef: MutableRefObject<(() => void) | null>;
  onNotify?: (message: string) => void;
}

export function ProseMediaModals({
  viewRef,
  prose,
  images,
  onUpdateImages,
  tableOpen,
  onCloseTable,
  imagePickerRef,
  onNotify,
}: ProseMediaModalsProps) {
  const [pendingImage, setPendingImage] = useState<PendingImage | null>(null);
  const [imageError, setImageError] = useState("");
  const [optimizing, setOptimizing] = useState(false);
  const [tableRows, setTableRows] = useState(3);
  const [tableColumns, setTableColumns] = useState(3);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceRange = useRef<{ from: number; to: number } | null>(null);
  const importing = useRef(false);
  const alive = useRef(true);
  const imagesRef = useRef(images);
  imagesRef.current = images;

  useEffect(() => {
    imagePickerRef.current = () => {
      replaceRange.current = null;
      fileInputRef.current?.click();
    };
    return () => {
      imagePickerRef.current = null;
    };
  }, [imagePickerRef]);

  const beginImport = async (file: File, position?: number) => {
    const view = viewRef.current;
    if (!view || view.state.readOnly || importing.current) return;
    importing.current = true;
    const state = view.state;
    const selection = replaceRange.current || state.selection.main;
    replaceRange.current = null;
    try {
      setImageError("");
      const original = await readProseImage(file);
      const decoded = new Image();
      decoded.src = original;
      await decoded.decode();
      if (decoded.naturalWidth * decoded.naturalHeight > 40_000_000) {
        throw new Error("Choose an image with fewer than 40 million pixels.");
      }
      if (alive.current && viewRef.current === view && view.state.doc === state.doc) {
        setPendingImage({
          original,
          name: nextProseImageName(imagesRef.current),
          state,
          from: position ?? selection.from,
          to: position ?? selection.to,
        });
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not import image.";
      if (alive.current) {
        setImageError(msg);
        onNotify?.(msg);
      }
    } finally {
      importing.current = false;
    }
  };

  useEffect(() => {
    alive.current = true;
    if (!prose) return;
    const onReplace = (event: Event) => {
      replaceRange.current = (event as CustomEvent<{ from: number; to: number }>).detail;
      fileInputRef.current?.click();
    };
    const onPaste = (event: ClipboardEvent) => {
      const view = viewRef.current;
      if (!view || !view.hasFocus) return;
      const file = Array.from(event.clipboardData?.files || []).find((f) => f.type.startsWith("image/"));
      if (file) {
        event.preventDefault();
        void beginImport(file);
      }
    };
    document.addEventListener("actone:replace-prose-image", onReplace);
    document.addEventListener("paste", onPaste, true);
    return () => {
      alive.current = false;
      document.removeEventListener("actone:replace-prose-image", onReplace);
      document.removeEventListener("paste", onPaste, true);
    };
  }, [prose, viewRef]);

  const insertImage = (optimized: boolean) => {
    const view = viewRef.current;
    if (!view || !pendingImage) return;
    if (view.state.doc !== pendingImage.state.doc || view.state.readOnly) {
      setPendingImage(null);
      setImageError("The document changed. Please insert the image again.");
      return;
    }
    const url = optimized ? pendingImage.optimized || pendingImage.original : pendingImage.original;
    const name = nextProseImageName(imagesRef.current);
    const nextImages = { ...imagesRef.current, [name]: url };
    imagesRef.current = nextImages;
    onUpdateImages(nextImages);
    const insert = `\n\n![${imageDescription(pendingImage.name)}](${name})\n\n`;
    view.dispatch({
      changes: { from: pendingImage.from, to: pendingImage.to, insert },
      selection: { anchor: pendingImage.from + insert.length },
      userEvent: "input",
    });
    setPendingImage(null);
    view.focus();
  };

  const optimizeImage = async () => {
    if (!pendingImage) return;
    setOptimizing(true);
    try {
      const optimized = await optimizeProseImage(pendingImage.original);
      if (alive.current) {
        setPendingImage((current) =>
          current?.original === pendingImage.original ? { ...current, optimized } : current,
        );
      }
    } catch {
      if (alive.current) setImageError("Could not optimize this image. You can keep the original.");
    } finally {
      if (alive.current) setOptimizing(false);
    }
  };

  const validTable =
    Number.isInteger(tableRows) &&
    tableRows >= 1 &&
    tableRows <= 50 &&
    Number.isInteger(tableColumns) &&
    tableColumns >= 1 &&
    tableColumns <= 12;

  const handleInsertTable = (event: FormEvent) => {
    event.preventDefault();
    const view = viewRef.current;
    if (!view || view.state.readOnly || !validTable) return;
    const row = (cells: string[]) => "| " + cells.join(" | ") + " |";
    const insert =
      "\n\n" +
      [
        row(Array.from({ length: tableColumns }, (_, i) => `Column ${i + 1}`)),
        row(Array(tableColumns).fill("---")),
        ...Array.from({ length: tableRows }, () => row(Array(tableColumns).fill(""))),
      ].join("\n") +
      "\n\n";
    const selection = view.state.selection.main;
    view.dispatch({
      changes: { from: selection.from, to: selection.to, insert },
      selection: { anchor: selection.from + insert.length },
      userEvent: "input",
    });
    onCloseTable();
    view.focus();
  };

  const originalKb = pendingImage ? Math.round((pendingImage.original.split(",")[1].length * 3) / 4 / 1024) : 0;
  const optimizedKb = pendingImage?.optimized
    ? Math.round((pendingImage.optimized.split(",")[1].length * 3) / 4 / 1024)
    : 0;

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        aria-label="Import prose image"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void beginImport(file);
          event.target.value = "";
        }}
      />

      {pendingImage && (
        <Sheet label="Insert image" onClose={() => { if (!optimizing) setPendingImage(null); }}>
          <div className="dialog-form">
            <h2 className="dialog-title">Insert Image</h2>
            {imageError && <p className="dialog-error" role="alert">{imageError}</p>}
            <div className="dialog-field-group">
              <label htmlFor="prose-image-desc" className="dialog-field-label">
                Image description
              </label>
              <input
                id="prose-image-desc"
                type="text"
                className="dialog-input"
                value={pendingImage.name}
                onChange={(e) =>
                  setPendingImage((current) => (current ? { ...current, name: e.target.value } : current))
                }
              />
            </div>
            <img
              src={pendingImage.optimized || pendingImage.original}
              alt={pendingImage.name}
              style={{ maxWidth: "100%", maxHeight: 220, objectFit: "contain", borderRadius: 6 }}
            />
            <p className="dialog-field-label" style={{ margin: 0 }}>
              Original: {originalKb} KB{pendingImage.optimized ? ` · Optimized: ${optimizedKb} KB` : ""}
            </p>
            <div className="dialog-actions" style={{ flexWrap: "wrap" }}>
              <button type="button" className="dialog-btn-cancel" disabled={optimizing} onClick={() => setPendingImage(null)}>
                Cancel
              </button>
              <button type="button" className="dialog-btn-cancel" disabled={optimizing} onClick={() => insertImage(false)}>
                Keep original
              </button>
              {pendingImage.optimized ? (
                <button type="button" className="dialog-btn-submit" onClick={() => insertImage(true)}>
                  Insert optimized
                </button>
              ) : (
                <button type="button" className="dialog-btn-submit" disabled={optimizing} onClick={() => void optimizeImage()}>
                  {optimizing ? "Optimizing…" : "Optimize"}
                </button>
              )}
            </div>
          </div>
        </Sheet>
      )}

      {tableOpen && (
        <Sheet label="Insert table" onClose={onCloseTable}>
          <form className="dialog-form" onSubmit={handleInsertTable}>
            <h2 className="dialog-title">Insert Table</h2>
            <div style={{ display: "flex", gap: 12 }}>
              <div className="dialog-field-group" style={{ flex: 1 }}>
                <label htmlFor="prose-table-rows" className="dialog-field-label">
                  Body rows
                </label>
                <input
                  id="prose-table-rows"
                  type="number"
                  className="dialog-input"
                  min={1}
                  max={50}
                  value={tableRows}
                  onChange={(e) => setTableRows(Number(e.target.value))}
                />
              </div>
              <div className="dialog-field-group" style={{ flex: 1 }}>
                <label htmlFor="prose-table-cols" className="dialog-field-label">
                  Columns
                </label>
                <input
                  id="prose-table-cols"
                  type="number"
                  className="dialog-input"
                  min={1}
                  max={12}
                  value={tableColumns}
                  onChange={(e) => setTableColumns(Number(e.target.value))}
                />
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="dialog-btn-cancel" onClick={onCloseTable}>
                Cancel
              </button>
              <button type="submit" className="dialog-btn-submit" disabled={!validTable}>
                Insert table
              </button>
            </div>
          </form>
        </Sheet>
      )}
    </>
  );
}
