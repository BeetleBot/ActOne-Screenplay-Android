import { useEffect, useId, useRef, useState } from "react";
import type { EditorView } from "@codemirror/view";
import { ButtonActionDock } from "../ActionDock";
import { Icon } from "../Icons";
import { applyTitlePage, buildTitlePage, extractTitlePage } from "./titlePageModel";
import "./titlePage.css";

interface TitlePageEditorPageProps { editor: EditorView; onClose: () => void }
const fieldsToShow = [
  { key: "title", label: "Title" }, { key: "author", label: "Author" },
  { key: "credit", label: "Credit" }, { key: "source", label: "Source" },
  { key: "notes", label: "Notes", multiline: true }, { key: "contact", label: "Contact", multiline: true },
  { key: "draft date", label: "Draft Date" },
];
const aliases: Record<string, string> = { author: "authors", credit: "credits", "draft date": "date" };

export function TitlePageEditorPage({ editor, onClose }: TitlePageEditorPageProps) {
  const [fields, setFields] = useState(() => extractTitlePage(editor.state.doc.toString()).fields);
  const [error, setError] = useState("");
  const titleId = useId();
  const backRef = useRef<HTMLButtonElement>(null);
  const composing = useRef(false);
  const hasTitlePage = Object.values(fields).some((value) => value.trim());
  useEffect(() => { backRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const back = (event: Event) => { event.preventDefault(); onClose(); };
    window.addEventListener("actone:back-pressed", back);
    return () => window.removeEventListener("actone:back-pressed", back);
  }, [onClose]);

  function apply() {
    if (composing.current) return;
    const header = buildTitlePage(fields);
    if (header && extractTitlePage(header).body.trim()) {
      setError("Remove empty lines within a field. You can keep multiple consecutive lines in Notes and Contact.");
      return;
    }
    if (applyTitlePage(editor, fields)) onClose();
    else setError("Finish the current text input before applying changes.");
  }

  return <div className="title-page-editor" role="dialog" aria-modal="true" aria-labelledby={titleId}
    onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; }}>
    <header className="title-page-header">
      <button ref={backRef} type="button" className="title-page-icon-button" aria-label="Close Title Page editor" onClick={onClose}><Icon name="chevronLeft" size={22} /></button>
      <h1 id={titleId}>Title Page</h1>
      <button type="button" className="title-page-clear" aria-label="Clear Title Page" disabled={!hasTitlePage} onClick={() => { setFields({}); setError(""); }}><Icon name="trash" size={18} />Clear</button>
    </header>
    <div className="title-page-body">
      {!hasTitlePage && <p className="title-page-hint">Fill in the fields below to create a title page.</p>}
      {error && <p className="title-page-error" role="alert">{error}</p>}
      <div className="title-page-fields">
        {fieldsToShow.map(({ key, label, multiline }) => {
          const fieldKey = fields[key] === undefined && fields[aliases[key]] !== undefined ? aliases[key] : key;
          return <label className={`title-page-field${multiline ? " title-page-field-wide" : ""}`} key={key}>
          <span>{label}</span>
          {multiline ? <textarea aria-label={label} rows={3} value={fields[fieldKey] ?? ""} onChange={(event) => { setFields((current) => ({ ...current, [fieldKey]: event.target.value })); setError(""); }} />
            : <input type="text" aria-label={label} value={fields[fieldKey] ?? ""} onChange={(event) => { setFields((current) => ({ ...current, [fieldKey]: event.target.value })); setError(""); }} />}
        </label>; })}
      </div>
    </div>
    <ButtonActionDock scrollTarget=".title-page-body" label="Apply Changes" icon="check" onClick={apply} />
  </div>;
}
