import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { history, undo } from "@codemirror/commands";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parkingField, parkingHistory } from "./activityModel";
import { installSelectionActions } from "./SelectionActions";

Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();
const cleanups: (() => void)[] = [];
afterEach(() => { cleanups.splice(0).forEach((cleanup) => cleanup()); document.getSelection()?.removeAllRanges(); });
function setup() {
  const parent = document.createElement("div");
  document.body.appendChild(parent);
  const view = new EditorView({ parent, state: EditorState.create({ doc: "Selected text stays exact.", extensions: [history(), parkingHistory([])] }) });
  const openMenu = vi.fn();
  const dispose = installSelectionActions(view, openMenu);
  const bridge = (window as Window & { __actoneParkingSelection?: (action: string) => boolean }).__actoneParkingSelection!;
  const select = () => {
    const text = view.contentDOM.querySelector(".cm-line")!.firstChild!;
    const range = document.createRange();
    range.setStart(text, 0); range.setEnd(text, 13);
    document.getSelection()!.removeAllRanges();
    document.getSelection()!.addRange(range);
  };
  cleanups.push(() => { dispose(); view.destroy(); parent.remove(); });
  return { view, bridge, select, openMenu, dispose };
}

describe("selected-text parking action", () => {
  it("maps the native DOM selection to source text and parks it with undo", () => {
    const { view, bridge, select } = setup();
    select();
    expect(bridge("available")).toBe(true);
    expect(bridge("park")).toBe(true);
    expect(view.state.doc.toString()).toBe(" stays exact.");
    expect(view.state.field(parkingField)[0].text).toBe("Selected text");
    expect(undo(view)).toBe(true);
    expect(view.state.doc.toString()).toBe("Selected text stays exact.");
    expect(view.state.field(parkingField)).toEqual([]);
  });

  it("does not offer parking for an editor behind another activity page", () => {
    const { view, bridge, select } = setup();
    select();
    view.dom.setAttribute("inert", "");
    expect(bridge("available")).toBe(false);
    expect(bridge("park")).toBe(false);
    expect(view.state.doc.toString()).toBe("Selected text stays exact.");
  });

  it("rejects a cached selection after its source document changes", () => {
    const { view, bridge, select } = setup();
    select();
    expect(bridge("available")).toBe(true);
    document.getSelection()!.removeAllRanges();
    view.dispatch({ changes: { from: 0, insert: "Changed " } });
    expect(bridge("park")).toBe(false);
    expect(view.state.field(parkingField)).toEqual([]);
  });

  it("opens the browser selection menu without changing text and cleans up its native bridge", () => {
    const { view, select, openMenu, dispose } = setup();
    select();
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 40, clientY: 80 });
    view.contentDOM.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(openMenu).toHaveBeenCalledWith(expect.objectContaining({ range: { from: 0, to: 13 } }));
    expect(view.state.doc.toString()).toBe("Selected text stays exact.");
    dispose();
    expect((window as Window & { __actoneParkingSelection?: unknown }).__actoneParkingSelection).toBeUndefined();
  });
});
