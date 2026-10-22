import { useEffect, type ReactNode } from "react";
import "./sheet.css";

interface SheetProps {
  label: string;
  children: ReactNode;
  onClose: () => void;
}

export function Sheet({ label, children, onClose }: SheetProps) {
  useEffect(() => {
    const handleBackPressed = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    window.addEventListener("actone:back-pressed", handleBackPressed);
    return () => window.removeEventListener("actone:back-pressed", handleBackPressed);
  }, [onClose]);

  return (
    <div
      className="custom-sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-hidden="true"
    >
      <div
        className="custom-sheet-paper"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="custom-sheet-drag-handle" aria-hidden="true" />
        <div className="custom-sheet-content">
          {children}
        </div>
      </div>
    </div>
  );
}
