import { Icon } from "./Icons";

interface EditorTopBarProps {
  onBack: () => void;
  onOpenSettings: () => void;
  visible?: boolean;
}

export function EditorTopBar({ onBack, onOpenSettings, visible = true }: EditorTopBarProps) {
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
