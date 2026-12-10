import type { DocumentType } from "../document/desktopBundle";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Icon } from "./Icons";
import { NewDocumentDialog } from "./ProjectDialogs";
import { Sheet } from "./Sheet";
import type { Project } from "../document/project";
import type { DocumentAction } from "../document/projectDocuments";
import "./documentDropdownMenu.css";

interface DocumentDropdownMenuProps {
  open: boolean;
  anchorEl: HTMLElement | null;
  project: Project | null;
  onClose: () => void;
  onSelectScript: (scriptIndex: number) => void;
  onAddScript: (name: string, type: DocumentType) => void;
  onOpenStructures?: () => void;
  onManageDocument?: (action: DocumentAction) => Promise<void>;
}

type DocumentMode = "actions" | "rename" | "duplicate" | "delete";
interface DocumentMenu { fileName: string; mode: DocumentMode }
interface Drag { from: number; to: number }

export function DocumentDropdownMenu({ open, project, onClose, onSelectScript, onAddScript, onOpenStructures, onManageDocument }: DocumentDropdownMenuProps) {
  const [isNewDialogOpen, setIsNewDialogOpen] = useState(false);
  const [menu, setMenu] = useState<DocumentMenu | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null);

  const cancelDrag = () => { dragRef.current = null; setDrag(null); };
  useEffect(() => {
    if (!open) { cancelDrag(); setMenu(null); setIsNewDialogOpen(false); setMenuPos(null); }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const back = (event: Event) => {
      event.preventDefault();
      if (saving) return;
      if (dragRef.current) cancelDrag();
      else if (menu) setMenu(null);
      else if (isNewDialogOpen) setIsNewDialogOpen(false);
      else onClose();
    };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") back(event); };
    window.addEventListener("actone:back-pressed", back);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("actone:back-pressed", back);
      window.removeEventListener("keydown", escape);
    };
  }, [open, menu, isNewDialogOpen, saving, onClose]);

  if (!open || !project) return null;

  const scripts = project.bundle.scripts;
  const menuIndex = scripts.findIndex((script) => script.fileName === menu?.fileName);
  const target = menuIndex >= 0 ? scripts[menuIndex] : null;

  const run = async (action: DocumentAction) => {
    if (!onManageDocument) return;
    try {
      setSaving(true);
      setError("");
      await onManageDocument(action);
      setMenu(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update document");
    } finally {
      setSaving(false);
    }
  };

  const openActions = (index: number, button: HTMLElement) => {
    const script = scripts[index];
    if (!script) return;
    const rect = button.getBoundingClientRect();
    const right = Math.max(16, window.innerWidth - rect.right);
    const top = Math.min(rect.bottom + 4, window.innerHeight - 160);
    setMenuPos({ top, right });
    setMenu({ fileName: script.fileName, mode: "actions" });
  };

  const onPointerDown = (fromIndex: number, event: PointerEvent<HTMLButtonElement>) => {
    if (scripts.length < 2 || !onManageDocument) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const initial: Drag = { from: fromIndex, to: fromIndex };
    dragRef.current = initial;
    setDrag(initial);
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current || !listRef.current) return;
    const clientY = event.clientY;
    const items = Array.from(listRef.current.querySelectorAll<HTMLElement>("[data-document-index]"));
    let closestIndex = dragRef.current.to;
    let closestDistance = Number.POSITIVE_INFINITY;
    for (const item of items) {
      const idx = Number(item.dataset.documentIndex);
      const rect = item.getBoundingClientRect();
      const mid = rect.top + rect.height / 2;
      const distance = Math.abs(mid - clientY);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = idx;
      }
    }
    if (closestIndex !== dragRef.current.to && closestIndex >= 0 && closestIndex < scripts.length) {
      const next: Drag = { from: dragRef.current.from, to: closestIndex };
      dragRef.current = next;
      setDrag(next);
    }
  };

  const onPointerEnd = async () => {
    const current = dragRef.current;
    cancelDrag();
    if (!current || current.from === current.to || !onManageDocument) return;
    await run({ type: "move", index: current.from, to: current.to });
  };

  return (
    <>
      <div className="project-dropup-backdrop" onClick={onClose} />
      <div className="project-dropup-container" role="dialog" aria-modal="true" aria-label="Project documents">
        <div className="document-dropdown-header">
          <div className="document-dropdown-heading">
            <span className="document-dropdown-title">Project</span>
            <span className="document-dropdown-project-name">{project.name}</span>
          </div>
          <span className="document-dropdown-count">{scripts.length} files</span>
        </div>
        <p className="document-manage-hint">Drag the handle to reorder files</p>
        <div ref={listRef} className="document-dropdown-list">
          {scripts.map((script, index) => {
            const active = index === project.activeScript;
            const prose = script.type === "markdown";
            const canvas = script.type === "canvas";
            const displayName = script.fileName.split("/").pop() ?? script.name;
            const isDragging = drag?.from === index;
            const isDropTarget = drag && drag.to === index && drag.from !== index;
            return (
              <div key={script.fileName} data-document-index={index}
                className={`document-dropdown-row${active ? " active" : ""}${isDragging ? " dragging" : ""}${isDropTarget ? " drop-target" : ""}`}>
                {onManageDocument && scripts.length > 1 && (
                  <button type="button" className="document-drag-handle" aria-label={`Reorder ${displayName}`}
                    onPointerDown={(event) => onPointerDown(index, event)}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerEnd}
                    onPointerCancel={cancelDrag}>
                    <Icon name="drag" size={16} />
                  </button>
                )}
                <button type="button" className={`document-dropdown-item${active ? " active" : ""}`}
                  aria-current={active ? "true" : undefined}
                  onClick={() => {
                    onSelectScript(index); onClose();
                  }}>
                  <span className="document-dropdown-item-name">{displayName}</span>
                  <span className="document-dropdown-badge"><span className={`tag ${prose ? "prose" : "script"}`}>{canvas ? "CANVAS" : prose ? "PROSE" : "SCRIPT"}</span></span>
                </button>
                {onManageDocument && <button type="button" className="document-more-button" aria-label={`Options for ${displayName}`}
                  aria-haspopup="menu" aria-expanded={menu?.fileName === script.fileName && menu.mode === "actions"}
                  onClick={(event) => openActions(index, event.currentTarget)}><Icon name="more" size={20} /></button>}
              </div>
            );
          })}
        </div>
        <div className="document-dropdown-divider" />
        <div className="document-dropdown-actions-row">
          <button type="button" className="document-dropdown-new-btn" onClick={() => setIsNewDialogOpen(true)}><Icon name="plus" size={16} /><span>New Document</span></button>
          {onOpenStructures && (
            <button type="button" className="document-dropdown-secondary-btn" onClick={() => { onClose(); onOpenStructures(); }}><Icon name="activity" size={16} /><span>Structures</span></button>
          )}
        </div>
      </div>

      {menu?.mode === "actions" && target && menuPos && (
        <>
          <div className="document-actions-backdrop" onClick={() => setMenu(null)} />
          <div className="document-actions-popover" role="menu" style={{ top: `${menuPos.top}px`, right: `${menuPos.right}px` }}>
            <button type="button" role="menuitem" className="document-actions-item" onClick={() => { setName(target.name); setMenu({ ...menu, mode: "rename" }); }}>
              Rename
            </button>
            <button type="button" role="menuitem" className="document-actions-item" onClick={() => {
              let copy = `${target.name} Copy`; let n = 2;
              while (scripts.some((script) => script.name.toLowerCase() === copy.toLowerCase())) copy = `${target.name} Copy ${n++}`;
              setName(copy); setMenu({ ...menu, mode: "duplicate" });
            }}>
              Duplicate
            </button>
            <button type="button" role="menuitem" className="document-actions-item delete" onClick={() => { setMenu({ ...menu, mode: "delete" }); }}>
              Delete
            </button>
          </div>
        </>
      )}

      {menu && menu.mode !== "actions" && target && <Sheet label="Document options" onClose={() => { if (!saving) setMenu(null); }}>
        <div className="document-options" aria-busy={saving} inert={saving}>
          <h2 className="dialog-title">{menu.mode === "delete" ? "Delete document?" : menu.mode === "rename" ? "Rename document" : "Duplicate document"}</h2>
          {menu.mode === "delete" ? <>
            <p>Delete “{target.name}” and its document notes and tasks? This cannot be undone.</p>
            <div className="dialog-actions">
              <button type="button" disabled={saving} onClick={() => setMenu(null)}>Cancel</button>
              <button type="button" disabled={saving} className="document-delete-action" onClick={() => void run({ type: "delete", index: menuIndex })}>Delete document</button>
            </div>
          </> : <form onSubmit={(event) => { event.preventDefault(); void run({ type: menu.mode as "rename" | "duplicate", index: menuIndex, name }); }}>
            <label className="dialog-field-label" htmlFor="manage-document-name">Document name</label>
            <input id="manage-document-name" className="dialog-input" autoFocus maxLength={100} value={name} disabled={saving} onChange={(event) => setName(event.target.value)} />
            <div className="dialog-actions">
              <button type="button" disabled={saving} onClick={() => setMenu(null)}>Cancel</button>
              <button type="submit" disabled={saving || !name.trim()}>{menu.mode === "rename" ? "Save" : "Create copy"}</button>
            </div>
          </form>}
          {error && <p role="alert">{error}</p>}
        </div>
      </Sheet>}
      <NewDocumentDialog open={isNewDialogOpen} onClose={() => setIsNewDialogOpen(false)} onSubmit={(docName, docType) => { onAddScript(docName, docType); setIsNewDialogOpen(false); onClose(); }} />
    </>
  );
}
