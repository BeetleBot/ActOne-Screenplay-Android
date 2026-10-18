import { useEffect, useState } from "react";

interface EditorHeaderProps {
  displayName: string;
  isSaving: boolean;
  typewriter?: boolean;
  visible: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

export function EditorHeader({
  displayName,
  isSaving,
  typewriter,
  visible,
  onClick,
}: EditorHeaderProps) {
  const [showSavingFlash, setShowSavingFlash] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    if (isSaving) {
      setShowSavingFlash(true);
    } else if (showSavingFlash) {
      // Keep showing for ~1.2s after saving completes for clear feedback
      timer = window.setTimeout(() => {
        setShowSavingFlash(false);
      }, 1200);
    }
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, [isSaving, showSavingFlash]);

  const isPillVisible = visible || showSavingFlash;

  return (
    <header className={`editor-top-bar${isPillVisible ? "" : " hidden"}`}>
      <button
        type="button"
        className={`document-title-button${showSavingFlash ? " saving" : ""}`}
        aria-label="Switch document"
        onClick={onClick}
      >
        <span className="document-title-text">
          {showSavingFlash ? "Saving..." : displayName}
        </span>
        {typewriter && !showSavingFlash && (
          <span className="document-typewriter-dot" title="Typewriter mode" />
        )}
      </button>
    </header>
  );
}
