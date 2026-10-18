import { ThemeLogo } from "./ThemeLogo";

interface FloatingCommandButtonProps {
  onClick: () => void;
}

export function FloatingCommandButton({ onClick }: FloatingCommandButtonProps) {
  return (
    <button
      type="button"
      className="floating-command-button"
      aria-label="Open command palette"
      onClick={onClick}
    >
      <ThemeLogo size={24} />
    </button>
  );
}
