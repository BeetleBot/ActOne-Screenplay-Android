import { useEffect, useState, type MouseEvent } from "react";
import { Icon } from "./Icons";

export interface EditorHeaderProps {
  displayName: string;
  isSaving: boolean;
  typewriter?: boolean;
  visible: boolean;
  onClick: (e: MouseEvent<HTMLButtonElement>) => void;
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

export interface EditorButtonsProps {
  onBack: () => void;
  onOpenSettings: () => void;
  visible?: boolean;
}

export function EditorButtons({ onBack, onOpenSettings, visible = true }: EditorButtonsProps) {
  return (
    <div className={`editor-top-actions${visible ? "" : " hidden"}`}>
      <button
        type="button"
        className="top-floating-button"
        aria-label="Back to Welcome Screen"
        onClick={onBack}
        title="Back"
      >
        <Icon name="chevronLeft" size={20} />
      </button>

      <button
        type="button"
        className="top-floating-button"
        aria-label="Quick Settings"
        onClick={onOpenSettings}
        title="Quick Settings"
      >
        <Icon name="settings" size={19} />
      </button>
    </div>
  );
}

// Backward compatibility alias
export const EditorTopBar = EditorButtons;
export type EditorTopBarProps = EditorButtonsProps;
