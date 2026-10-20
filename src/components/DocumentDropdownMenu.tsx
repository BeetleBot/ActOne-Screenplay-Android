import { useEffect, useState } from "react";
import { Icon } from "./Icons";
import { NewDocumentDialog } from "./ProjectDialogs";
import type { Project } from "../document/project";
import "./documentDropdownMenu.css";

interface DocumentDropdownMenuProps {
  open: boolean;
  anchorEl: HTMLElement | null;
  project: Project | null;
  onClose: () => void;
  onSelectScript: (scriptIndex: number) => void;
  onAddScript: (name: string, type: "fountain" | "markdown") => void;
}

export function DocumentDropdownMenu({
  open,
  project,
  onClose,
  onSelectScript,
  onAddScript,
}: DocumentDropdownMenuProps) {
  const [isNewDialogOpen, setIsNewDialogOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleBackPressed = (event: Event) => {
      event.preventDefault();
      if (isNewDialogOpen) {
        setIsNewDialogOpen(false);
      } else {
        onClose();
      }
    };
    window.addEventListener("actone:back-pressed", handleBackPressed);
    return () => window.removeEventListener("actone:back-pressed", handleBackPressed);
  }, [open, isNewDialogOpen, onClose]);

  if (!open || !project) {
    return null;
  }

  return (
    <>
      <div className="project-dropup-backdrop" onClick={onClose} aria-hidden="true" />

      <div
        className="project-dropup-container"
        role="dialog"
        aria-modal="true"
        aria-label="Project documents"
      >
        <div className="document-dropdown-header">
          <div className="document-dropdown-heading">
            <span className="document-dropdown-title">Project</span>
            <span className="document-dropdown-project-name">{project.name}</span>
          </div>
          <span className="document-dropdown-count">
            {project.bundle.scripts.length} {project.bundle.scripts.length === 1 ? "file" : "files"}
          </span>
        </div>

        <div className="document-dropdown-list">
          {project.bundle.scripts.map((script, index) => {
            const isMarkdown =
              script.type === "markdown" ||
              /\.(md|markdown)$/i.test(script.fileName || "");
            const isActive = index === project.activeScript;
            const displayName =
              script.fileName?.split("/").pop() ||
              (script.name.includes(".")
                ? script.name
                : `${script.name}.${isMarkdown ? "md" : "fountain"}`);

            return (
              <button
                key={script.fileName || `${script.name}-${index}`}
                type="button"
                className={`document-dropdown-item${isActive ? " active" : ""}${isMarkdown ? " disabled" : ""}`}
                disabled={isMarkdown}
                onClick={() => {
                  if (!isMarkdown) {
                    onSelectScript(index);
                    onClose();
                  }
                }}
              >
                <span className="document-dropdown-item-name">{displayName}</span>

                <div className="document-dropdown-badge">
                  <span className={`tag ${isMarkdown ? "prose" : "script"}`}>
                    {isMarkdown ? "PROSE" : "SCRIPT"}
                  </span>
                  {isActive && <span className="document-dropdown-check" aria-label="Current document">✓</span>}
                </div>
              </button>
            );
          })}
        </div>

        <div className="document-dropdown-divider" />

        <button
          type="button"
          className="document-dropdown-new-btn"
          onClick={() => setIsNewDialogOpen(true)}
        >
          <Icon name="plus" size={16} />
          <span>New Document</span>
        </button>
      </div>

      <NewDocumentDialog
        open={isNewDialogOpen}
        onClose={() => setIsNewDialogOpen(false)}
        onSubmit={(docName, docType) => {
          onAddScript(docName, docType);
          setIsNewDialogOpen(false);
          onClose();
        }}
      />
    </>
  );
}

