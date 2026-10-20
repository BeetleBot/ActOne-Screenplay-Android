import { useEffect, useId, useRef, type CSSProperties, type KeyboardEvent } from "react";
import { Icon, type IconName } from "./Icons";
import "./activityButtons.css";

interface ActivityButtonsProps {
  open: boolean;
  hidden: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenNavigator?: () => void;
}

const activities: { icon: IconName; label: string }[] = [
  { icon: "navigator", label: "Scene Navigator" },
  { icon: "markers", label: "Marker list" },
  { icon: "notepad", label: "Notepad" },
  { icon: "parking", label: "Parking" },
];

export function ActivityButtons({ open, hidden, onOpenChange, onOpenNavigator }: ActivityButtonsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const hintId = useId();
  const focusOnOpen = useRef(false);

  useEffect(() => {
    if (!open) return;
    if (focusOnOpen.current) {
      listRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
      focusOnOpen.current = false;
    }
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        onOpenChange(false);
      }
    };
    const dismissOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (rootRef.current?.contains(document.activeElement)) triggerRef.current?.focus();
      onOpenChange(false);
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [open, onOpenChange]);

  const navigateButtons = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const buttons = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
      : (current + (event.key === "ArrowUp" ? -1 : 1) + buttons.length) % buttons.length;
    buttons[next]?.focus();
  };

  return (
    <div
      ref={rootRef}
      className={`activity-buttons${open ? " activity-buttons-open" : ""}${hidden ? " dock-item-hidden" : ""}`}
      inert={hidden}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onOpenChange(false);
      }}
    >
      <div
        ref={listRef}
        id={listId}
        className="activity-buttons-list"
        role="group"
        aria-label="Activity Buttons"
        aria-hidden={!open}
        inert={!open}
        onKeyDown={navigateButtons}
      >
        <span id={hintId} className="activity-buttons-hint">Coming soon</span>
        {activities.map((activity, index) => (
          <button
            key={activity.icon}
            type="button"
            className="activity-button"
            aria-label={activity.label}
            aria-disabled={activity.icon === "navigator" && onOpenNavigator ? undefined : true}
            aria-describedby={activity.icon === "navigator" && onOpenNavigator ? undefined : hintId}
            title={activity.icon === "navigator" && onOpenNavigator ? activity.label : `${activity.label} (Coming soon)`}
            style={{
              "--activity-rise": `${(activities.length - index) * 56 + 2}px`,
              "--activity-enter-delay": `${(activities.length - index - 1) * 12}ms`,
              "--activity-exit-delay": `${index * 10}ms`,
            } as CSSProperties}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => {
              if (activity.icon === "navigator" && onOpenNavigator) {
                onOpenChange(false);
                onOpenNavigator();
              }
            }}
          >
            <span className="activity-button-orb"><Icon name={activity.icon} size={22} /></span>
            <span className="activity-button-label" aria-hidden="true">{activity.label}</span>
          </button>
        ))}
      </div>
      <button
        ref={triggerRef}
        type="button"
        className="bottom-dock-action-button activity-buttons-trigger"
        aria-label="Activity Buttons"
        aria-expanded={open}
        aria-controls={listId}
        title="Activity Buttons"
        onPointerDown={(event) => event.preventDefault()}
        onClick={(event) => {
          focusOnOpen.current = !open && event.detail === 0;
          onOpenChange(!open);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            focusOnOpen.current = true;
            if (open) {
              listRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
              focusOnOpen.current = false;
            } else onOpenChange(true);
          }
        }}
      >
        <Icon name={open ? "close" : "activity"} size={22} />
      </button>
    </div>
  );
}
