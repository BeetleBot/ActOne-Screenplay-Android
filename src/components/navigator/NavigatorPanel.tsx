import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon } from "../Icons";

interface NavigatorPanelProps {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
}

export function NavigatorPanel({ title, children, footer, onClose }: NavigatorPanelProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    closeRef.current?.focus();
    return () => {
      requestAnimationFrame(() => {
        if (previous instanceof HTMLElement && previous.isConnected && !previous.closest("[inert]")) previous.focus();
      });
    };
  }, []);
  return (
    <div className="navigator-panel-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="navigator-panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header><h2 id={titleId}>{title}</h2><button ref={closeRef} type="button" className="navigator-icon-button" aria-label={`Close ${title}`} onClick={onClose}><Icon name="close" /></button></header>
        <div className="navigator-panel-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </section>
    </div>
  );
}
