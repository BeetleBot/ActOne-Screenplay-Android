import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Menu, MenuItem } from "@mui/material";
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
  onAddScript: (name: string, type: "fountain" | "markdown") => void;
  onManageDocument?: (action: DocumentAction) => Promise<void>;
}

type DocumentMode = "actions" | "rename" | "duplicate" | "delete";
interface DocumentMenu { fileName: string; mode: DocumentMode }
interface Drag { from: number; to: number }

export function DocumentDropdownMenu({ open, project, onClose, onSelectScript, onAddScript, onManageDocument }: DocumentDropdownMenuProps) {
  const [isNewDialogOpen, setIsNewDialogOpen] = useState(false);
  const [menu, setMenu] = useState<DocumentMenu | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [optionsAnchor, setOptionsAnchor] = useState<HTMLElement | null>(null);
  const cancelDrag = () => { dragRef.current = null; setDrag(null); };
  useEffect(() => {
    if (!open) { cancelDrag(); setMenu(null); setIsNewDialogOpen(false); setOptionsAnchor(null); }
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
    return () => { window.removeEventListener("actone:back-pressed", back); window.removeEventListener("keydown", escape); };
  }, [open, menu, isNewDialogOpen, onClose, saving]);

  if (!open || !project) return null;
  const scripts = project.bundle.scripts;
  const menuIndex = menu ? scripts.findIndex((script) => script.fileName === menu.fileName) : -1;
  const target = scripts[menuIndex];
  const openActions = (index: number, anchor: HTMLElement) => {
    setOptionsAnchor(anchor);
    setError("");
    setMenu({ fileName: scripts[index].fileName, mode: "actions" });
  };
  const run = async (action: DocumentAction) => {
    if (!onManageDocument || saving) return;
    setSaving(true); setError("");
    try { await onManageDocument(action); setMenu(null); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update this document."); }
    finally { setSaving(false); }
  };
  const moveDrag = (event: PointerEvent) => {
    const current = dragRef.current;
    const list = listRef.current;
    if (!current || !list) return;
    const bounds = list.getBoundingClientRect();
    if (event.clientY < bounds.top + 40) list.scrollTop -= 16;
    if (event.clientY > bounds.bottom - 40) list.scrollTop += 16;
    const rows = Array.from(list.querySelectorAll<HTMLElement>("[data-document-index]"));
    const row = rows.find((entry) => event.clientY < entry.getBoundingClientRect().bottom);
    const next = { ...current, to: row ? Number(row.dataset.documentIndex) : scripts.length - 1 };
    dragRef.current = next; setDrag(next);
  };
  const hasOverlay = Boolean(menu && menu.mode !== "actions") || isNewDialogOpen;
  return (
    <>
      <div className="project-dropup-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="project-dropup-container" role="dialog" aria-modal="true" aria-label="Project documents" inert={hasOverlay || saving}>
        <div className="document-dropdown-header">
          <div className="document-dropdown-heading">
            <span className="document-dropdown-title">Project</span>
            <span className="document-dropdown-project-name">{project.name}</span>
          </div>
          <span className="document-dropdown-count">{scripts.length} {scripts.length === 1 ? "file" : "files"}</span>
        </div>
        {error && !menu && <p role="alert">{error}</p>}
        {onManageDocument && <p className="document-manage-hint">Drag the handle to reorder files</p>}
        <div className="document-dropdown-list" ref={listRef}>
          {scripts.map((script, index) => {
            const prose = script.type === "markdown" || /\.(md|markdown)$/i.test(script.fileName);
            const active = index === project.activeScript;
            const displayName = script.fileName.split("/").pop() || script.name;
            return (
              <div key={script.fileName} data-document-index={index}
                className={`document-dropdown-row${active ? " active" : ""}${drag?.from === index ? " dragging" : ""}${drag?.to === index ? " drop-target" : ""}`}>
                {onManageDocument && <button type="button" className="document-drag-handle" aria-label={`Reorder ${displayName}`}
                  onPointerDown={(event) => {
                    if (event.button !== 0) return;
                    event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId);
                    const next = { from: index, to: index }; dragRef.current = next; setDrag(next);
                  }}
                  onPointerMove={moveDrag}
                  onPointerCancel={cancelDrag}
                  onLostPointerCapture={cancelDrag}
                  onPointerUp={(event) => {
                    const current = dragRef.current; cancelDrag();
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
                    if (current && current.from !== current.to) void run({ type: "move", index: current.from, to: current.to });
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                    event.preventDefault();
                    const to = index + (event.key === "ArrowUp" ? -1 : 1);
                    if (to >= 0 && to < scripts.length) void run({ type: "move", index, to });
                  }}><Icon name="drag" size={20} /></button>}
                <button type="button" className={`document-dropdown-item${active ? " active" : ""}${prose ? " disabled" : ""}`}
                  aria-disabled={prose || undefined} aria-current={active ? "true" : undefined}
                  onClick={() => {
                    if (!prose) { onSelectScript(index); onClose(); }
                  }}>
                  <span className="document-dropdown-item-name">{displayName}</span>
                  <span className="document-dropdown-badge"><span className={`tag ${prose ? "prose" : "script"}`}>{prose ? "PROSE" : "SCRIPT"}</span></span>
                </button>
                {onManageDocument && <button type="button" className="document-more-button" aria-label={`Options for ${displayName}`}
                  aria-haspopup="menu" aria-expanded={menu?.fileName === script.fileName && menu.mode === "actions"}
                  onClick={(event) => openActions(index, event.currentTarget)}><Icon name="more" size={20} /></button>}
              </div>
            );
          })}
        </div>
        <div className="document-dropdown-divider" />
        <button type="button" className="document-dropdown-new-btn" onClick={() => setIsNewDialogOpen(true)}><Icon name="plus" size={16} /><span>New Document</span></button>
      </div>
      <Menu anchorEl={optionsAnchor} open={Boolean(menu?.mode === "actions" && target)} onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}>
        <MenuItem onClick={() => { if (menu && target) { setName(target.name); setMenu({ ...menu, mode: "rename" }); } }}>Rename</MenuItem>
        <MenuItem onClick={() => {
          if (!menu || !target) return;
          let copy = `${target.name} Copy`; let n = 2;
          while (scripts.some((script) => script.name.toLowerCase() === copy.toLowerCase())) copy = `${target.name} Copy ${n++}`;
          setName(copy); setMenu({ ...menu, mode: "duplicate" });
        }}>Duplicate</MenuItem>
        <MenuItem onClick={() => { if (menu) setMenu({ ...menu, mode: "delete" }); }} sx={{ color: "error.main" }}>Delete</MenuItem>
      </Menu>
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
