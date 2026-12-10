import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { lineTypesField } from "./fountainSyntax";
import { structureBlocksAt, structureBlocksField, structureLines, structureLinesCompartment } from "./structureLines";

const source = `# Act One
## Arrival
.INT. STATION - DAY

Someone arrives.

## Departure
.EXT. ROAD - DAY

A bus leaves.

# Act Two
`;

describe("structure scopes", () => {
  it("keeps scene, sequence, and act boundaries separate", () => {
    const state = EditorState.create({ doc: source, extensions: [lineTypesField, structureBlocksField] });
    const blocks = state.field(structureBlocksField);
    expect(structureBlocksAt(blocks, 5).map((block) => [block.kind, block.startLine, block.endLine])).toEqual([
      ["section", 1, 11], ["subsection", 2, 6], ["scene", 3, 6],
    ]);
    expect(structureBlocksAt(blocks, 7).map((block) => block.startLine)).toEqual([1, 7]);
    expect(structureBlocksAt(blocks, 12).map((block) => block.startLine)).toEqual([12]);
  });

  it("updates the hierarchy when changing section depth", () => {
    const state = EditorState.create({ doc: source, extensions: [lineTypesField, structureBlocksField] });
    const next = state.update({ changes: { from: state.doc.line(7).from, insert: "#" } }).state;
    expect(structureBlocksAt(next.field(structureBlocksField), 8).map((block) => block.startLine)).toEqual([1, 7, 8]);
    const act = state.update({ changes: { from: state.doc.line(7).from, to: state.doc.line(7).from + 1 } }).state;
    expect(structureBlocksAt(act.field(structureBlocksField), 8).map((block) => block.startLine)).toEqual([7, 8]);
  });
});

describe("structure line navigation", () => {
  let view: EditorView;
  let host: HTMLDivElement;
  let width: number;
  let scrollIntoView: MockInstance<typeof EditorView.scrollIntoView>;

  beforeEach(() => {
    vi.useFakeTimers();
    width = 360;
    host = document.body.appendChild(document.createElement("div"));
    view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: source, selection: { anchor: source.length },
        extensions: [lineTypesField, structureLinesCompartment.of(structureLines(true))],
      }),
    });
    Object.defineProperty(view.dom, "clientWidth", { get: () => width });
    view.contentDOM.style.paddingLeft = "34px";
    vi.spyOn(view.scrollDOM, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 0, width, 850));
    vi.spyOn(view, "documentTop", "get").mockReturnValue(0);

    const targetLine = view.lineBlockAt(view.state.doc.line(5).from);
    vi.spyOn(view, "lineBlockAtHeight").mockReturnValue(targetLine);
    const lineBlockAt = view.lineBlockAt.bind(view);
    vi.spyOn(view, "lineBlockAt").mockImplementation((position) => {
      const block = lineBlockAt(position);
      if (position === view.state.doc.length) {
        Object.defineProperty(block, "bottom", { value: 850, configurable: true });
      }
      return block;
    });
    scrollIntoView = vi.spyOn(EditorView, "scrollIntoView");
  });

  afterEach(() => {
    view.destroy();
    host.remove();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function touch(type: string, clientX: number, clientY: number) {
    const point = { identifier: 1, clientX, clientY };
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "touches", { value: type === "touchend" ? [] : [point] });
    Object.defineProperty(event, "changedTouches", { value: [point] });
    view.scrollDOM.dispatchEvent(event);
    return event;
  }

  it("taps the innermost heading without moving the caret or taking focus", () => {
    touch("touchstart", 16, 120);
    expect(touch("touchend", 16, 120).defaultPrevented).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith(view.state.doc.line(3).from, { y: "start", yMargin: 8 });
    expect(view.state.selection.main.anchor).toBe(source.length);
    expect(view.hasFocus).toBe(false);
  });

  it("holds, follows the same finger across enlarged lanes, and jumps on release", () => {
    touch("touchstart", 16, 120);
    vi.advanceTimersByTime(HOLD_TEST_DELAY);
    const picker = view.dom.querySelector(".cm-structure-picker");
    expect(picker?.parentElement).toBe(view.dom);
    const lanes = [...view.dom.querySelectorAll<HTMLElement>(".cm-structure-picker-lane")];
    expect(lanes.map((lane) => lane.textContent)).toEqual(["ActAct One", "SequenceArrival", "SceneINT. STATION - DAY"]);
    lanes.forEach((lane, index) => {
      vi.spyOn(lane, "getBoundingClientRect").mockReturnValue(new DOMRect(38 + index * 90, 80, 90, 88));
    });
    touch("touchmove", 248, 120);
    expect(lanes[2].classList.contains("is-selected")).toBe(true);
    touch("touchmove", 147, 120);
    expect(lanes[1].classList.contains("is-selected")).toBe(true);
    expect(scrollIntoView).not.toHaveBeenCalled();
    touch("touchend", 147, 120);
    expect(scrollIntoView).toHaveBeenCalledWith(view.state.doc.line(2).from, { y: "start", yMargin: 8 });
    expect(document.querySelector(".cm-structure-picker")).toBeNull();
  });

  it("allows a swipe to scroll and cancels when the finger is lifted outside the picker", () => {
    touch("touchstart", 16, 120);
    expect(touch("touchmove", 16, 155).defaultPrevented).toBe(false);
    vi.advanceTimersByTime(HOLD_TEST_DELAY);
    expect(document.querySelector(".cm-structure-picker")).toBeNull();
    touch("touchend", 16, 155);

    touch("touchstart", 16, 120);
    vi.advanceTimersByTime(HOLD_TEST_DELAY);
    touch("touchend", 16, 120);
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(document.querySelector(".cm-structure-picker")).toBeNull();
  });

  it("uses the unified phone-style picker on tablet widths and removes gesture handlers when disabled", () => {
    width = 900;
    touch("touchstart", 16, 120);
    vi.advanceTimersByTime(HOLD_TEST_DELAY);
    const picker = view.dom.querySelector(".cm-structure-picker");
    expect(picker?.parentElement).toBe(view.dom);
    touch("touchend", 16, 120);
    vi.setSystemTime(Date.now() + 500);
    view.scrollDOM.dispatchEvent(new MouseEvent("click", { clientX: 16, clientY: 120, bubbles: true, cancelable: true }));
    expect(scrollIntoView).toHaveBeenLastCalledWith(view.state.doc.line(3).from, { y: "start", yMargin: 8 });
    view.dispatch({ effects: structureLinesCompartment.reconfigure(structureLines(false)) });
    scrollIntoView.mockClear();
    touch("touchstart", 24, 120);
    touch("touchend", 24, 120);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

const HOLD_TEST_DELAY = 400;
