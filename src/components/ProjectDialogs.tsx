import type { DocumentType } from "../document/desktopBundle";
import { useState, useEffect, type FormEvent } from "react";
import { Sheet } from "./Sheet";

/* -------------------------------------------------------------------------- */
/* New Project Dialog                                                         */
/* -------------------------------------------------------------------------- */

export interface NewProjectDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (projectName: string) => void;
}

export function NewProjectDialog({
  open,
  onClose,
  onSubmit,
}: NewProjectDialogProps) {
  const [name, setName] = useState("Untitled");

  if (!open) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim() || "Untitled";
    onSubmit(trimmed);
  };

  return (
    <Sheet label="New project" onClose={onClose}>
      <form className="dialog-form" onSubmit={handleSubmit}>
        <h2 className="dialog-title">New Project</h2>

        <div className="dialog-field-group">
          <label htmlFor="new-project-title" className="dialog-field-label">
            Project name
          </label>
          <input
            id="new-project-title"
            type="text"
            className="dialog-input"
            autoFocus
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Untitled"
          />
        </div>

        <div className="dialog-actions">
          <button type="button" className="dialog-btn-cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="dialog-btn-submit"
            disabled={!name.trim()}
          >
            Create Project
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/* -------------------------------------------------------------------------- */
/* Rename Project Dialog                                                      */
/* -------------------------------------------------------------------------- */

export interface RenameProjectDialogProps {
  open: boolean;
  initialName?: string;
  onClose: () => void;
  onRename: (newName: string) => void;
}

export function RenameProjectDialog({
  open,
  initialName = "",
  onClose,
  onRename,
}: RenameProjectDialogProps) {
  const [name, setName] = useState(initialName);

  useEffect(() => {
    setName(initialName);
  }, [initialName]);

  if (!open) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed) onRename(trimmed);
    onClose();
  };

  return (
    <Sheet label="Rename screenplay" onClose={onClose}>
      <form className="dialog-form" onSubmit={handleSubmit}>
        <h2 className="dialog-title">Rename Screenplay</h2>

        <div className="dialog-field-group">
          <label htmlFor="draft-name" className="dialog-field-label">
            Screenplay name
          </label>
          <input
            id="draft-name"
            type="text"
            className="dialog-input"
            autoFocus
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Screenplay name"
          />
        </div>

        <div className="dialog-actions">
          <button type="button" className="dialog-btn-cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="dialog-btn-submit"
            disabled={!name.trim()}
          >
            Save
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/* -------------------------------------------------------------------------- */
/* New Document Dialog                                                        */
/* -------------------------------------------------------------------------- */

export interface NewDocumentDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (name: string, type: DocumentType) => void;
}

export function NewDocumentDialog({
  open,
  onClose,
  onSubmit,
}: NewDocumentDialogProps) {
  const [name, setName] = useState("");
  const [docType, setDocType] = useState<DocumentType>("fountain");

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSubmit(trimmed, docType);
    setName("");
    onClose();
  };

  return (
    <Sheet label="New document" onClose={onClose}>
      <form className="dialog-form" onSubmit={handleSubmit}>
        <h2 className="dialog-title">New Document</h2>

        <div className="dialog-field-group">
          <label htmlFor="new-document-name" className="dialog-field-label">
            Document name
          </label>
          <input
            id="new-document-name"
            type="text"
            className="dialog-input"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Chapter 1 or Episode 2"
          />
        </div>

        <div className="dialog-field-group">
          <span className="dialog-field-label">Document Type</span>
          <div className="dialog-radio-group" role="radiogroup" aria-label="Document Type">
            <label className="dialog-radio-card">
              <input
                type="radio"
                name="document-type"
                value="fountain"
                checked={docType === "fountain"}
                onChange={() => setDocType("fountain")}
              />
              <span className="dialog-radio-label">Screenplay (.fountain)</span>
            </label>

            <label className="dialog-radio-card">
              <input
                type="radio"
                name="document-type"
                value="markdown"
                checked={docType === "markdown"}
                onChange={() => setDocType("markdown")}
              />
              <span className="dialog-radio-label">Prose (.md)</span>
            </label>
            <label className="dialog-radio-card">
              <input type="radio" name="document-type" value="canvas" checked={docType === "canvas"}
                onChange={() => setDocType("canvas")} />
              <span className="dialog-radio-label">Canvas (.excalidraw)</span>
            </label>
          </div>
        </div>

        <div className="dialog-actions">
          <button type="button" className="dialog-btn-cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="dialog-btn-submit"
            disabled={!name.trim()}
          >
            Create
          </button>
        </div>
      </form>
    </Sheet>
  );
}
