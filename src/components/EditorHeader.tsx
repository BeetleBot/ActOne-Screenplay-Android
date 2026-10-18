interface EditorHeaderProps {
  displayName: string;
  status: string;
  typewriter: boolean;
  visible: boolean;
  onRename: () => void;
}

export function EditorHeader({
  displayName,
  status,
  typewriter,
  visible,
  onRename,
}: EditorHeaderProps) {
  return (
    <header className={`editor-top-bar${visible ? "" : " hidden"}`}>
      <button
        type="button"
        className="document-title-button"
        aria-label="Rename screenplay"
        onClick={onRename}
      >
        <span className="document-title-text">{displayName}</span>
        <span className="document-status-text">
          {status}
          {typewriter ? " · Typewriter" : ""}
        </span>
      </button>
    </header>
  );
}
