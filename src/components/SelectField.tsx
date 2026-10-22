import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icons";
import "./selectField.css";

export interface SelectOption { value: string; label: string }
interface SelectFieldProps {
  id: string;
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}
interface MenuPosition { left: number; top: number; width: number; maxHeight: number; above: boolean }

/** Flip above the field when needed, keeping the menu inside the visible viewport. */
export function selectMenuPosition(anchor: Pick<DOMRect, "left" | "top" | "bottom" | "width">, viewport: { left: number; top: number; width: number; height: number }, count: number): MenuPosition {
  const margin = 12, gap = 6;
  const width = Math.min(Math.max(anchor.width, 200), Math.max(0, viewport.width - margin * 2));
  const left = Math.max(viewport.left + margin, Math.min(anchor.left, viewport.left + viewport.width - margin - width));
  const below = Math.max(0, viewport.top + viewport.height - margin - anchor.bottom - gap);
  const aboveSpace = Math.max(0, anchor.top - viewport.top - margin - gap);
  const desired = Math.min(320, count * 46 + 12);
  const above = below < desired && aboveSpace > below;
  const maxHeight = Math.min(desired, above ? aboveSpace : below);
  return { left, width, maxHeight, above, top: above ? anchor.top - gap - maxHeight : anchor.bottom + gap };
}

export function SelectField({ id, label, value, options, onChange, disabled = false }: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const selectedLabel = options.find((option) => option.value === value)?.label ?? value;
  const positioned = position !== null;
  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    setPosition(null);
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    let frame = 0;
    const place = () => {
      frame = 0;
      const anchor = rootRef.current;
      if (!anchor) return;
      const viewport = window.visualViewport;
      setPosition(selectMenuPosition(anchor.getBoundingClientRect(), {
        left: viewport?.offsetLeft ?? 0, top: viewport?.offsetTop ?? 0,
        width: viewport?.width ?? window.innerWidth, height: viewport?.height ?? window.innerHeight,
      }, options.length));
    };
    const schedule = (event?: Event) => {
      if (event?.target instanceof Node && menuRef.current?.contains(event.target)) return;
      if (!frame) frame = requestAnimationFrame(place);
    };
    place();
    window.addEventListener("resize", schedule);
    document.addEventListener("scroll", schedule, true);
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => schedule());
    if (rootRef.current) observer?.observe(rootRef.current);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
      document.removeEventListener("scroll", schedule, true);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
    };
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) close();
    };
    const back = (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      close(true);
    };
    document.addEventListener("pointerdown", outside);
    // Close the menu before its Settings/Export page handles Android Back.
    window.addEventListener("actone:back-pressed", back, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("actone:back-pressed", back, true);
    };
  }, [open, close]);

  useLayoutEffect(() => {
    if (!open || !position) return;
    const selected = optionRefs.current[selectedIndex];
    selected?.focus({ preventScroll: true });
    if (selected && menuRef.current) menuRef.current.scrollTop = Math.max(0, selected.offsetTop - menuRef.current.clientHeight / 2 + selected.offsetHeight / 2);
    // Position updates while scrolling must not reset focus or menu scroll.
  }, [open, positioned, selectedIndex]);

  function choose(nextValue: string) {
    if (!triggerRef.current?.matches(":disabled") && nextValue !== value) onChange(nextValue);
    close(true);
  }

  return <div className="select-field" ref={rootRef}>
    <span className="select-field-label" id={`${id}-label`}>{label}</span>
    <button id={id} ref={triggerRef} type="button" className="select-field-trigger" disabled={disabled}
      aria-labelledby={`${id}-label ${id}-value`} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${id}-options` : undefined}
      onClick={() => open ? close() : setOpen(true)}>
      <span id={`${id}-value`} className="select-field-value">{selectedLabel}</span><Icon name="chevronDown" size={16} className="select-field-chevron" />
    </button>
    {open && createPortal(<div id={`${id}-options`} ref={menuRef} className="select-field-options" role="listbox" aria-labelledby={`${id}-label`}
      data-placement={position?.above ? "above" : "below"} style={position ? { left: position.left, top: position.top, width: position.width, maxHeight: position.maxHeight } : { visibility: "hidden" }}>
      {options.map((option, index) => <button key={option.value} ref={(element) => { optionRefs.current[index] = element; }} type="button" role="option"
        aria-selected={option.value === value} className={`select-field-option${option.value === value ? " selected" : ""}`} onClick={() => choose(option.value)}>
        <span>{option.label}</span>{option.value === value && <Icon name="check" size={17} />}
      </button>)}
    </div>, rootRef.current?.closest('[role="dialog"]') ?? document.body)}
  </div>;
}
