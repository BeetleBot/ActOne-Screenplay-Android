import { useState } from "react";
import { Sheet } from "./Sheet";
import { Icon } from "./Icons";
import {
  STRUCTURE_TEMPLATES,
  buildStructureFountain,
  type StructureTemplate,
} from "../screenplay/structures";
import "./structureTemplates.css";

export interface StructureTemplatesSheetProps {
  open: boolean;
  onClose: () => void;
  onInsertAtCursor: (text: string) => void;
  onAppendToEnd: (text: string) => void;
  onOverwrite: (text: string) => void;
  onCreateNewScript: (name: string, text: string) => void;
  hasOpenProject: boolean;
}

export function StructureTemplatesSheet({
  open,
  onClose,
  onInsertAtCursor,
  onAppendToEnd,
  onOverwrite,
  onCreateNewScript,
  hasOpenProject,
}: StructureTemplatesSheetProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<StructureTemplate>(
    STRUCTURE_TEMPLATES[0]
  );
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

  if (!open) return null;

  const handleInsertAtCursor = () => {
    onInsertAtCursor(buildStructureFountain(selectedTemplate, false));
    onClose();
  };

  const handleAppend = () => {
    onAppendToEnd(buildStructureFountain(selectedTemplate, true));
    onClose();
  };

  const handleOverwrite = () => {
    if (!confirmOverwrite) {
      setConfirmOverwrite(true);
      return;
    }
    onOverwrite(buildStructureFountain(selectedTemplate, true));
    onClose();
  };

  const handleCreateNewScript = () => {
    const scriptName = selectedTemplate.name.replace(/[^a-zA-Z0-9_-]/g, "_");
    onCreateNewScript(scriptName, buildStructureFountain(selectedTemplate, true));
    onClose();
  };

  return (
    <Sheet label="Story Structures & Beat Sheets" onClose={onClose}>
      <div className="structure-sheet-container">
        {/* Header */}
        <div className="structure-sheet-header">
          <div className="structure-sheet-icon">
            <Icon name="activity" size={22} />
          </div>
          <div className="structure-sheet-titles">
            <h2 className="structure-sheet-title">Story Structures & Beat Sheets</h2>
            <p className="structure-sheet-subtitle">Choose a classic framework to outline your narrative</p>
          </div>
        </div>

        {/* Templates List */}
        <div className="structure-template-list" role="listbox" aria-label="Available structures">
          {STRUCTURE_TEMPLATES.map((tmpl) => {
            const isSelected = selectedTemplate.name === tmpl.name;
            return (
              <button
                key={tmpl.name}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  setSelectedTemplate(tmpl);
                  setConfirmOverwrite(false);
                }}
                className={`structure-template-card${isSelected ? " selected" : ""}`}
              >
                <div className="structure-card-header">
                  <span className="structure-card-name">{tmpl.name}</span>
                  <span className="structure-card-badge">{tmpl.beats.length} beats</span>
                </div>
                <p className="structure-card-desc">{tmpl.description}</p>
              </button>
            );
          })}
        </div>

        {/* Selected Template Beat Preview Box */}
        <div className="structure-preview-box">
          <span className="structure-preview-label">
            Included Beats ({selectedTemplate.beats.length})
          </span>
          <p className="structure-preview-text">
            {selectedTemplate.beats.map((b) => b.label).join(" • ")}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="structure-sheet-actions">
          {hasOpenProject && (
            <div className="structure-editor-row">
              <button
                type="button"
                className="structure-btn-primary"
                onClick={handleInsertAtCursor}
              >
                Insert at Cursor
              </button>
              <button
                type="button"
                className="structure-btn-secondary"
                onClick={handleAppend}
              >
                Append to End
              </button>
            </div>
          )}

          <button
            type="button"
            className={hasOpenProject ? "structure-btn-secondary" : "structure-btn-primary"}
            onClick={handleCreateNewScript}
          >
            {hasOpenProject ? "Add as New Document" : "Start Project with Template"}
          </button>

          {hasOpenProject && (
            <button
              type="button"
              className={`structure-btn-text${confirmOverwrite ? " confirm" : ""}`}
              onClick={handleOverwrite}
            >
              {confirmOverwrite
                ? "Tap again to confirm overwriting current document"
                : "Overwrite current document..."}
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
