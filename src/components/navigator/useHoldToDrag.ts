import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type TouchEvent as ReactTouchEvent, type RefObject } from "react";
import { LineType } from "../../parser";
import { outlineBlockEnd, outlineKey, type OutlineItem } from "./navigatorModel";
import type { OutlineDropTarget } from "../../editor/moveOutlineBlock";

export const HOLD_TO_DRAG_MS = 400;

interface HoldToDragOptions {
  items: OutlineItem[];
  lineCount: number;
  listRef: RefObject<HTMLDivElement | null>;
  version: string;
  enabled: boolean;
  onMove: (item: OutlineItem, target: OutlineDropTarget, version: string) => void;
  onExpand: (key: string) => void;
}

interface DragState {
  item: OutlineItem;
  x: number;
  y: number;
  target: OutlineDropTarget | null;
}

/** Touch scrolls normally until a stationary hold; mouse/pen use the same gesture. */
export function useHoldToDrag(options: HoldToDragOptions) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const config = useRef(options);
  config.current = options;
  const cleanup = useRef<(() => void) | null>(null);
  const suppressUntil = useRef(0);
  const active = useRef(false);
  useEffect(() => () => cleanup.current?.(), []);
  useEffect(() => { if (!options.enabled) cleanup.current?.(); }, [options.enabled]);

  const start = useCallback((item: OutlineItem, x: number, y: number, touch: boolean, pointerId?: number) => {
    if (!config.current.enabled || item.line.type !== LineType.heading) return;
    cleanup.current?.();
    const version = config.current.version;
    let lastX = x;
    let lastY = y;
    let finished = false;
    let frame = 0;
    let expandTimer: ReturnType<typeof setTimeout> | undefined;
    let target: OutlineDropTarget | null = null;
    const end = outlineBlockEnd(config.current.items, item, config.current.lineCount);

    const updateTarget = () => {
      const list = config.current.listRef.current;
      if (!list) return;
      const bounds = list.getBoundingClientRect();
      let next: OutlineDropTarget | null = null;
      const root = list.parentElement?.querySelector<HTMLElement>("[data-nav-root]")?.getBoundingClientRect();
      if (root && lastX >= root.left && lastX <= root.right && lastY >= root.top && lastY <= root.bottom) {
        next = { line: null, placement: "root" };
      } else if (lastX >= bounds.left && lastX <= bounds.right && lastY >= bounds.top && lastY <= bounds.bottom) {
        const rows = list.querySelectorAll<HTMLElement>("[data-nav-line]");
        for (const row of rows) {
          const rect = row.getBoundingClientRect();
          if (lastY < rect.top || lastY > rect.bottom) continue;
          const line = Number(row.dataset.navLine);
          if (line >= item.index && line < end) break;
          const fraction = rect.height ? (lastY - rect.top) / rect.height : 0;
          next = { line, placement: row.dataset.navSection === "true" && fraction >= 0.25 && fraction <= 0.8
            ? "inside" : fraction < 0.5 ? "before" : "after" };
          break;
        }
      }
      if (next?.line !== target?.line || next?.placement !== target?.placement) {
        clearTimeout(expandTimer);
        target = next;
        if (next?.placement === "inside") {
          const section = config.current.items.find((entry) => entry.index === next.line);
          if (section) expandTimer = setTimeout(() => config.current.onExpand(outlineKey(section)), 500);
        }
      }
      setDrag({ item, x: lastX, y: lastY, target });
    };
    const autoScroll = () => {
      if (finished) return;
      const list = config.current.listRef.current;
      if (list && active.current) {
        const bounds = list.getBoundingClientRect();
        const distance = lastY < bounds.top + 44 ? lastY - bounds.top - 44
          : lastY > bounds.bottom - 44 ? lastY - bounds.bottom + 44 : 0;
        if (distance && lastX >= bounds.left && lastX <= bounds.right) {
          const previousScroll = list.scrollTop;
          list.scrollTop += Math.sign(distance) * Math.min(16, Math.abs(distance) / 3);
          if (list.scrollTop !== previousScroll) updateTarget();
        }
      }
      frame = requestAnimationFrame(autoScroll);
    };
    const timer = setTimeout(() => {
      active.current = true;
      updateTarget();
      frame = requestAnimationFrame(autoScroll);
    }, HOLD_TO_DRAG_MS);

    function finish(commit: boolean) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      clearTimeout(expandTimer);
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", pointerMove);
      document.removeEventListener("pointerup", pointerUp);
      document.removeEventListener("pointercancel", cancel);
      document.removeEventListener("touchmove", touchMove);
      document.removeEventListener("touchend", touchEnd);
      document.removeEventListener("touchcancel", cancel);
      document.removeEventListener("keydown", keyDown, true);
      window.removeEventListener("blur", cancel);
      const wasActive = active.current;
      if (wasActive) suppressUntil.current = Date.now() + 400;
      active.current = false;
      cleanup.current = null;
      setDrag(null);
      if (commit && wasActive && target) config.current.onMove(item, target, version);
    }
    const cancel = () => finish(false);
    const move = (nextX: number, nextY: number, event: Event) => {
      lastX = nextX;
      lastY = nextY;
      if (!active.current) {
        if (Math.hypot(lastX - x, lastY - y) > 10) finish(false);
      } else {
        if (event.cancelable) event.preventDefault();
        updateTarget();
      }
    };
    const pointerMove = (event: PointerEvent) => { if (event.pointerId === pointerId) move(event.clientX, event.clientY, event); };
    const pointerUp = (event: PointerEvent) => { if (event.pointerId === pointerId) finish(true); };
    const touchMove = (event: TouchEvent) => {
      if (event.touches.length !== 1) finish(false);
      else move(event.touches[0].clientX, event.touches[0].clientY, event);
    };
    const touchEnd = () => finish(true);
    const keyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        finish(false);
      }
    };
    if (touch) {
      document.addEventListener("touchmove", touchMove, { passive: false });
      document.addEventListener("touchend", touchEnd);
      document.addEventListener("touchcancel", cancel);
    } else {
      document.addEventListener("pointermove", pointerMove, { passive: false });
      document.addEventListener("pointerup", pointerUp);
      document.addEventListener("pointercancel", cancel);
    }
    document.addEventListener("keydown", keyDown, true);
    window.addEventListener("blur", cancel);
    cleanup.current = cancel;
  }, []);

  const excluded = (target: EventTarget) => target instanceof Element && Boolean(target.closest("[data-no-drag], input, textarea"));
  const onPointerDown = useCallback((event: ReactPointerEvent, item: OutlineItem) => {
      if (event.pointerType === "touch" || event.button !== 0 || excluded(event.target)) return;
      start(item, event.clientX, event.clientY, false, event.pointerId);
  }, [start]);
  const onTouchStart = useCallback((event: ReactTouchEvent, item: OutlineItem) => {
      if (event.touches.length !== 1 || excluded(event.target)) { cleanup.current?.(); return; }
      start(item, event.touches[0].clientX, event.touches[0].clientY, true);
  }, [start]);
  return {
    drag,
    cancel: () => cleanup.current?.(),
    suppressClick: () => Date.now() < suppressUntil.current,
    onPointerDown,
    onTouchStart,
  };
}
