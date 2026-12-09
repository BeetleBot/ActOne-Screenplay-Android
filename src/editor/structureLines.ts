import { Compartment, StateField, type Extension } from "@codemirror/state";
import { EditorView, layer, RectangleMarker, ViewPlugin } from "@codemirror/view";
import { lineTypesField, LINE_SECTION, LINE_HEADING } from "./fountainSyntax";
import "./structureLines.css";

const WIDE_EDITOR = 768;
const HOLD_DELAY = 360;
const MOVE_TOLERANCE = 9;
const KINDS = ["section", "subsection", "scene"] as const;
const LABELS = { section: "Act", subsection: "Sequence", scene: "Scene" } as const;
const PHONE_OFFSETS = [23, 17, 11];
const TABLET_OFFSETS = [92, 82, 72];
const STROKE_WIDTHS = [1, 1.5, 2];
const END_GAPS = [3, 5, 7];

export function structureSectionDepth(text: string) {
  return text.trimStart().startsWith("##") ? 2 : 1;
}

export interface StructureBlock {
  kind: "section" | "subsection" | "scene";
  startLine: number;
  endLine: number;
}

export function computeStructureBlocks(
  doc: { lines: number; line: (n: number) => { text: string } },
  types: readonly number[]
): StructureBlock[] {
  const blocks: StructureBlock[] = [];
  const lines = doc.lines;
  if (lines === 0 || types.length === 0) return blocks;
  let activeSectionStart = -1;
  let activeSubsectionStart = -1;
  let activeSceneStart = -1;
  for (let i = 1; i <= lines; i++) {
    const type = types[i - 1];
    if (type === LINE_SECTION) {
      const lineText = doc.line(i).text;
      const depth = structureSectionDepth(lineText);
      if (depth === 1) {
        if (activeSceneStart !== -1) {
          blocks.push({ kind: "scene", startLine: activeSceneStart, endLine: i - 1 });
          activeSceneStart = -1;
        }
        if (activeSubsectionStart !== -1) {
          blocks.push({ kind: "subsection", startLine: activeSubsectionStart, endLine: i - 1 });
          activeSubsectionStart = -1;
        }
        if (activeSectionStart !== -1) {
          blocks.push({ kind: "section", startLine: activeSectionStart, endLine: i - 1 });
        }
        activeSectionStart = i;
      } else {
        if (activeSceneStart !== -1) {
          blocks.push({ kind: "scene", startLine: activeSceneStart, endLine: i - 1 });
          activeSceneStart = -1;
        }
        if (activeSubsectionStart !== -1) {
          blocks.push({ kind: "subsection", startLine: activeSubsectionStart, endLine: i - 1 });
        }
        activeSubsectionStart = i;
      }
    } else if (type === LINE_HEADING) {
      if (activeSceneStart !== -1) {
        blocks.push({ kind: "scene", startLine: activeSceneStart, endLine: i - 1 });
      }
      activeSceneStart = i;
    }
  }
  if (activeSceneStart !== -1) {
    blocks.push({ kind: "scene", startLine: activeSceneStart, endLine: lines });
  }
  if (activeSubsectionStart !== -1) {
    blocks.push({ kind: "subsection", startLine: activeSubsectionStart, endLine: lines });
  }
  if (activeSectionStart !== -1) {
    blocks.push({ kind: "section", startLine: activeSectionStart, endLine: lines });
  }
  return blocks;
}

export const structureBlocksField = StateField.define<StructureBlock[]>({
  create(state) {
    const types = state.field(lineTypesField, false);
    return types ? computeStructureBlocks(state.doc, types) : [];
  },
  update(blocks, tr) {
    if (!tr.docChanged) return blocks;
    // Classification can propagate beyond an edit (for example, removing the
    // blank line before a scene). Compare every structural type, not just the
    // changed range, before reusing cached line-number scopes.
    if (tr.startState.doc.lines === tr.state.doc.lines) {
      const oldTypes = tr.startState.field(lineTypesField, false);
      const newTypes = tr.state.field(lineTypesField, false);
      let touchesStructure = !oldTypes || !newTypes;
      if (oldTypes && newTypes) {
        touchesStructure = newTypes.some((type, i) =>
          type !== oldTypes[i] &&
          (type === LINE_SECTION || type === LINE_HEADING ||
           oldTypes[i] === LINE_SECTION || oldTypes[i] === LINE_HEADING)
        );
      }
      // Changing # to ## keeps the type but changes the scope.
      tr.changes.iterChangedRanges((fromA, toA, fromB, toB) => {
        const oldStart = tr.startState.doc.lineAt(fromA).number;
        const oldEnd = tr.startState.doc.lineAt(toA).number;
        const newStart = tr.state.doc.lineAt(fromB).number;
        const newEnd = tr.state.doc.lineAt(toB).number;
        for (let i = oldStart; i <= oldEnd && !touchesStructure; i++) {
          if (oldTypes?.[i - 1] === LINE_SECTION) touchesStructure = true;
        }
        for (let i = newStart; i <= newEnd && !touchesStructure; i++) {
          if (newTypes?.[i - 1] === LINE_SECTION) touchesStructure = true;
        }
      });
      if (!touchesStructure) return blocks;
    }
    const types = tr.state.field(lineTypesField, false);
    return types ? computeStructureBlocks(tr.state.doc, types) : [];
  },
});

export function structureBlocksAt(blocks: readonly StructureBlock[], line: number) {
  return blocks.filter((block) => block.startLine <= line && line <= block.endLine)
    .sort((left, right) => KINDS.indexOf(left.kind) - KINDS.indexOf(right.kind));
}

function gutterGeometry(view: EditorView) {
  const bounds = view.scrollDOM.getBoundingClientRect();
  const content = view.contentDOM.getBoundingClientRect();
  const padding = Number.parseFloat(getComputedStyle(view.contentDOM).paddingLeft) || 0;
  return {
    bounds,
    textLeft: content.left + padding * view.scaleX,
    wide: view.dom.clientWidth >= WIDE_EDITOR,
  };
}

const lines = layer({
  above: true,
  class: "cm-android-structure-layer",
  update: (update) => update.docChanged || update.viewportChanged || update.geometryChanged,
  markers(view) {
    const blocks = view.state.field(structureBlocksField);
    const { bounds, textLeft, wide } = gutterGeometry(view);
    const documentOffset = view.documentTop - bounds.top + view.scrollDOM.scrollTop * view.scaleY;
    const start = view.state.doc.lineAt(view.viewport.from).number;
    const end = view.state.doc.lineAt(view.viewport.to).number;
    return blocks.filter((block) => block.endLine >= start && block.startLine <= end).flatMap((block) => {
      const first = view.lineBlockAt(view.state.doc.line(block.startLine).from);
      const last = view.lineBlockAt(view.state.doc.line(block.endLine).from);
      const kind = KINDS.indexOf(block.kind);
      const offset = (wide ? TABLET_OFFSETS : PHONE_OFFSETS)[kind];
      const width = STROKE_WIDTHS[kind] + (wide ? 0.5 : 0);
      const textOrigin = textLeft - bounds.left + view.scrollDOM.scrollLeft * view.scaleX;
      const left = textOrigin - offset * view.scaleX;
      const top = documentOffset + first.top * view.scaleY;
      const height = Math.max(4, last.bottom - first.top) * view.scaleY;
      // Give the gutter its own touch surface so holding it cannot select editor text.
      const hitLeft = wide ? left - 3.5 * view.scaleX : textOrigin - 30 * view.scaleX;
      const hitWidth = (wide ? 10 : 26) * view.scaleX;
      const endGap = Math.min(END_GAPS[kind] * view.scaleY, height - 4 * view.scaleY);
      return [
        new RectangleMarker("cm-android-structure-hit", hitLeft, top, hitWidth, height),
        new RectangleMarker(
          `cm-android-structure-line structure-${block.kind}`,
          left + ((wide ? 3 : 2) - width) * view.scaleX / 2,
          top, width * view.scaleX, height - endGap,
        ),
      ];
    });
  },
});

interface GutterTarget {
  blocks: StructureBlock[];
  wide: boolean;
  textLeft: number;
}

function gutterTarget(view: EditorView, x: number, y: number): GutterTarget | null {
  const { bounds, textLeft, wide } = gutterGeometry(view);
  const unit = view.scaleX;
  if (x < bounds.left + 4 || x > textLeft - 4 * unit || y < bounds.top || y >= bounds.bottom) return null;
  const height = (y - view.documentTop) / view.scaleY;
  if (height < 0 || height >= view.lineBlockAt(view.state.doc.length).bottom) return null;
  const position = view.lineBlockAtHeight(height).from;
  const line = view.state.doc.lineAt(position).number;
  const blocks = structureBlocksAt(view.state.field(structureBlocksField), line);
  if (!blocks.length) return null;
  return { blocks, wide, textLeft };
}

function wideTarget(view: EditorView, target: GutterTarget, x: number) {
  return target.blocks.find((block) => {
    const left = target.textLeft - TABLET_OFFSETS[KINDS.indexOf(block.kind)] * view.scaleX;
    return Math.abs(x - left - view.scaleX * 1.5) <= 5 * view.scaleX;
  });
}

function jump(view: EditorView, block: StructureBlock) {
  const position = view.state.doc.line(block.startLine).from;
  view.dispatch({ effects: EditorView.scrollIntoView(position, { y: "start", yMargin: 8 }) });
}

interface Gesture {
  id: number;
  x: number;
  y: number;
  blocks: StructureBlock[];
  timer: number;
}

class StructureGestures {
  private gesture: Gesture | null = null;
  private picker: HTMLDivElement | null = null;
  private items: HTMLDivElement[] = [];
  private selected = -1;
  private suppressMouseUntil = 0;

  constructor(private readonly view: EditorView) {
    const scroller = view.scrollDOM;
    scroller.addEventListener("touchstart", this.start, { passive: true });
    scroller.addEventListener("touchmove", this.move, { passive: false });
    scroller.addEventListener("touchend", this.end, { passive: false });
    scroller.addEventListener("touchcancel", this.clear);
    scroller.addEventListener("scroll", this.clear, { passive: true });
    scroller.addEventListener("contextmenu", this.contextMenu);
    scroller.addEventListener("mousedown", this.mouseDown, true);
    scroller.addEventListener("click", this.click, true);
    window.addEventListener("actone:back-pressed", this.back);
  }

  update(update: { docChanged: boolean }) {
    if (update.docChanged) this.clear();
  }

  destroy() {
    this.clear();
    const scroller = this.view.scrollDOM;
    scroller.removeEventListener("touchstart", this.start);
    scroller.removeEventListener("touchmove", this.move);
    scroller.removeEventListener("touchend", this.end);
    scroller.removeEventListener("touchcancel", this.clear);
    scroller.removeEventListener("scroll", this.clear);
    scroller.removeEventListener("contextmenu", this.contextMenu);
    scroller.removeEventListener("mousedown", this.mouseDown, true);
    scroller.removeEventListener("click", this.click, true);
    window.removeEventListener("actone:back-pressed", this.back);
  }

  private clear = () => {
    if (this.gesture) window.clearTimeout(this.gesture.timer);
    this.gesture = null;
    this.picker?.remove();
    this.picker = null;
    this.items = [];
    this.selected = -1;
  };

  private back = (event: Event) => {
    if (!this.picker) return;
    event.preventDefault();
    this.clear();
  };

  private start = (event: TouchEvent) => {
    this.clear();
    if (event.touches.length !== 1) return;
    const touch = event.touches[0];
    const target = gutterTarget(this.view, touch.clientX, touch.clientY);
    if (!target) return;
    const block = target.wide ? wideTarget(this.view, target, touch.clientX) : null;
    if (target.wide && !block) return;
    const blocks = block ? [block] : target.blocks;
    const timer = target.wide ? 0 : window.setTimeout(() => this.openPicker(target.textLeft), HOLD_DELAY);
    this.gesture = { id: touch.identifier, x: touch.clientX, y: touch.clientY, blocks, timer };
  };

  private openPicker(textLeft: number) {
    const gesture = this.gesture;
    if (!gesture) return;
    const picker = document.createElement("div");
    picker.className = "cm-structure-picker";
    picker.setAttribute("aria-hidden", "true");
    const editor = this.view.dom;
    const bounds = editor.getBoundingClientRect();
    const left = Math.max(8, (textLeft - bounds.left) / this.view.scaleX - 2);
    picker.style.left = `${left}px`;
    picker.style.width = `${Math.min(gesture.blocks.length * 104, Math.max(0, editor.clientWidth - left - 8))}px`;
    for (const block of gesture.blocks) {
      const item = document.createElement("div");
      item.className = `cm-structure-picker-lane structure-${block.kind}`;
      const level = document.createElement("strong");
      level.textContent = LABELS[block.kind];
      const heading = document.createElement("span");
      heading.textContent = this.view.state.doc.line(block.startLine).text.trim()
        .replace(/^#+\s*|^\.(?!\.)/, "").replace(/\[\[.*?\]\]/g, "").trim();
      item.append(level, heading);
      picker.append(item);
      this.items.push(item);
    }
    editor.append(picker);
    const height = picker.offsetHeight;
    const touchTop = (gesture.y - bounds.top) / this.view.scaleY;
    picker.style.top = `${Math.max(8, Math.min(touchTop - height / 2, editor.clientHeight - height - 8))}px`;
    this.picker = picker;
  }

  private selectAt(x: number, y: number) {
    const index = this.items.findIndex((item) => {
      const bounds = item.getBoundingClientRect();
      return x >= bounds.left && x < bounds.right && y >= bounds.top && y <= bounds.bottom;
    });
    if (index === this.selected) return;
    this.items[this.selected]?.classList.remove("is-selected");
    this.items[index]?.classList.add("is-selected");
    this.selected = index;
  }

  private move = (event: TouchEvent) => {
    const gesture = this.gesture;
    if (!gesture) return;
    const touch = Array.from(event.touches).find((point) => point.identifier === gesture.id);
    if (!touch || event.touches.length !== 1) {
      this.clear();
      return;
    }
    if (this.picker && event.cancelable) {
      event.preventDefault();
      this.selectAt(touch.clientX, touch.clientY);
    } else if (Math.hypot(touch.clientX - gesture.x, touch.clientY - gesture.y) > MOVE_TOLERANCE) {
      this.clear();
    }
  };

  private end = (event: TouchEvent) => {
    const gesture = this.gesture;
    if (!gesture) return;
    const touch = Array.from(event.changedTouches).find((point) => point.identifier === gesture.id);
    if (!touch) return;
    if (this.picker) this.selectAt(touch.clientX, touch.clientY);
    const moved = Math.hypot(touch.clientX - gesture.x, touch.clientY - gesture.y) > MOVE_TOLERANCE;
    const target = this.picker ? gesture.blocks[this.selected] : moved ? undefined : gesture.blocks.at(-1);
    if (event.cancelable) event.preventDefault();
    this.suppressMouseUntil = Date.now() + 450;
    this.clear();
    if (target) jump(this.view, target);
  };

  private contextMenu = (event: MouseEvent) => {
    if (this.gesture) event.preventDefault();
  };

  private mouseTarget(event: MouseEvent) {
    if (event.button !== 0 || Date.now() < this.suppressMouseUntil) return;
    const target = gutterTarget(this.view, event.clientX, event.clientY);
    if (target) return target.wide ? wideTarget(this.view, target, event.clientX) : target.blocks.at(-1);
  }

  private mouseDown = (event: MouseEvent) => {
    if (this.mouseTarget(event)) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  private click = (event: MouseEvent) => {
    const target = this.mouseTarget(event);
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    jump(this.view, target);
  };
}

const structureGestures = ViewPlugin.fromClass(StructureGestures);
export const structureLinesCompartment = new Compartment();

export function structureLines(enabled: boolean): Extension {
  return enabled ? [
    structureBlocksField,
    lines,
    structureGestures,
    EditorView.editorAttributes.of({ class: "cm-android-structure-enabled" }),
  ] : [];
}
