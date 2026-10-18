import { useEffect, useState } from "react";
import { ThemeLogo } from "./ThemeLogo";

interface FloatingCommandButtonProps {
  onClick: () => void;
}

export function FloatingCommandButton({ onClick }: FloatingCommandButtonProps) {
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  useEffect(() => {
    const handleViewportChange = () => {
      if (!window.visualViewport) return;
      const vv = window.visualViewport;
      // Calculate how much the visual viewport shifted up due to software keyboard
      const diff = window.innerHeight - vv.height - vv.offsetTop;
      setKeyboardOffset(diff > 20 ? diff : 0);
    };

    window.visualViewport?.addEventListener("resize", handleViewportChange);
    window.visualViewport?.addEventListener("scroll", handleViewportChange);
    handleViewportChange();

    return () => {
      window.visualViewport?.removeEventListener("resize", handleViewportChange);
      window.visualViewport?.removeEventListener("scroll", handleViewportChange);
    };
  }, []);

  return (
    <button
      type="button"
      className="floating-command-button"
      aria-label="Open command palette"
      onClick={onClick}
      style={{
        bottom: `calc(max(16px, env(safe-area-inset-bottom)) + ${keyboardOffset}px)`,
      }}
    >
      <ThemeLogo size={24} />
    </button>
  );
}
