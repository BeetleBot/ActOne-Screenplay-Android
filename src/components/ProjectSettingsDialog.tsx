import { useEffect, useState } from "react";
import { getDisplayName } from "../platform/files";
import { pickProjectThumbnail, type ProjectDetails, type ThumbnailQuality } from "../utils/projectThumbnail";
import { Icon } from "./Icons";
import "./settings/settingsPage.css";
import "./projectSettings.css";

interface ProjectSettingsDialogProps {
  name: string;
  path: string;
  initial: ProjectDetails;
  onClose: () => void;
  onSave: (details: ProjectDetails) => Promise<boolean>;
}

export function ProjectSettingsDialog({ name, path, initial, onClose, onSave }: ProjectSettingsDialogProps) {
  const [details, setDetails] = useState(initial);
  const [imageQuality, setImageQuality] = useState<ThumbnailQuality>("compressed");
  const [fileName, setFileName] = useState(path.startsWith("content://") ? name : path.split(/[/\\]/).pop() || name);
  const [busy, setBusy] = useState(false);
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!path.startsWith("content://")) return;
    let current = true;
    void getDisplayName(path).then(value => { if (current && value) setFileName(value); });
    return () => { current = false; };
  }, [path]);

  useEffect(() => {
    const back = (event: Event) => {
      event.preventDefault();
      if (!busy) onClose();
    };
    window.addEventListener("actone:back-pressed", back);
    return () => window.removeEventListener("actone:back-pressed", back);
  }, [busy, onClose]);

  async function chooseImage() {
    setError("");
    try {
      const image = await pickProjectThumbnail(imageQuality);
      if (image) setDetails(previous => ({ ...previous, projectThumbnail: image }));
    } catch {
      setError("Could not open this image. Choose a PNG, JPEG, or WebP file.");
    }
  }

  async function save() {
    setBusy(true);
    setError("");
    setApplied(false);
    try {
      const saved = await onSave({ ...details, projectGenre: details.projectGenre.trim(), projectLogline: details.projectLogline.trim() });
      if (saved) setApplied(true);
      else setError("Could not save the project settings.");
    } catch {
      setError("Could not save the project settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="settings-page project-settings-page" aria-labelledby="project-settings-title">
      <header className="settings-page-header">
        <button type="button" className="settings-page-back" aria-label="Close Project Settings" disabled={busy} onClick={onClose}>
          <Icon name="chevronLeft" size={22} />
        </button>
        <h1 id="project-settings-title">Project Settings</h1>
      </header>
      <form className="settings-page-body project-settings-form" onSubmit={event => { event.preventDefault(); if (!busy) void save(); }}>
        <section className="settings-group">
        <label className="dialog-field-group">
          <span className="dialog-field-label">Project name</span>
          <input className="dialog-input" value={fileName} readOnly />
        </label>
        <label className="dialog-field-group">
          <span className="dialog-field-label">Genre</span>
          <input className="dialog-input" value={details.projectGenre} maxLength={100} disabled={busy}
            onChange={event => setDetails({ ...details, projectGenre: event.target.value })} />
        </label>
        <label className="dialog-field-group">
          <span className="dialog-field-label">Logline</span>
          <textarea className="dialog-input" value={details.projectLogline} maxLength={500} rows={2} disabled={busy}
            onChange={event => setDetails({ ...details, projectLogline: event.target.value })} />
        </label>
        <div className="project-settings-cover">
          {details.projectThumbnail && <img alt="Project image" src={details.projectThumbnail} />}
          <button type="button" className="dialog-btn-cancel" disabled={busy} onClick={() => void chooseImage()}>{details.projectThumbnail ? "Change image" : "Add image"}</button>
          {details.projectThumbnail && (
            <button type="button" className="dialog-btn-cancel" disabled={busy}
              onClick={() => setDetails({ ...details, projectThumbnail: null })}>Remove image</button>
          )}
        </div>
        <div className="project-settings-quality">
          <div className="project-settings-quality-row">
            <span className="dialog-field-label">Image quality</span>
            <div className="project-settings-quality-toggle" role="group" aria-label="Image quality">
              <button
                type="button"
                aria-pressed={imageQuality === "compressed"}
                className={imageQuality === "compressed" ? "is-active" : ""}
                disabled={busy}
                onClick={() => setImageQuality("compressed")}
              >
                Compressed
              </button>
              <button
                type="button"
                aria-pressed={imageQuality === "high"}
                className={imageQuality === "high" ? "is-active" : ""}
                disabled={busy}
                onClick={() => setImageQuality("high")}
              >
                High quality
              </button>
            </div>
          </div>
          <p className={`project-settings-quality-note${imageQuality === "high" ? " is-warning" : ""}`}>
            {imageQuality === "high"
              ? "Saving in high quality will increase the .actone file size. Re-select an image to apply."
              : "Compressed keeps your .actone file size small."}
          </p>
        </div>
        </section>
        {error && <p role="alert">{error}</p>}
        <div className="dialog-actions">
          {applied && <span role="status">Applied</span>}
          <button type="submit" className="dialog-btn-submit" disabled={busy}>Apply</button>
        </div>
      </form>
    </div>
  );
}
