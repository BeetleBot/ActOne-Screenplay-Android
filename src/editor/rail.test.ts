import { EditorState } from "@codemirror/state";
import { EditorView, type ViewUpdate } from "@codemirror/view";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Rail, rail, sceneAtPosition, sceneAtRatio, sceneStops, pageStops, railBehaviourEffect, railPaginationEffect } from "./rail";

const source = "Title: Film\n\nINT. HOUSE - DAY #2A# [[color blue]]\n\nAction.\n\n# Act Two\n\n.EXT. GARDEN - NIGHT\n\nAction.\n\nINT. CAR - DAY";
const cleanups: (() => void)[] = [];
afterEach(() => { cleanups.splice(0).forEach((cleanup) => cleanup()); vi.unstubAllGlobals(); vi.useRealTimers(); });

function mountRail() {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => window.setTimeout(() => callback(performance.now()), 16));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => window.clearTimeout(id));
  const dom = document.createElement("div");
  const scrollDOM = document.createElement("div");
  const contentDOM = document.createElement("div");
  dom.append(scrollDOM); scrollDOM.append(contentDOM); document.body.append(dom);
  Object.defineProperties(scrollDOM, { clientHeight: { value: 500 }, scrollHeight: { value: 5000 } });
  scrollDOM.getBoundingClientRect = () => new DOMRect(0, 100, 400, 500);
  const stops = sceneStops(source);
  const view = {
    dom, scrollDOM, contentDOM, composing: false,
    state: EditorState.create({ doc: source, selection: { anchor: 3, head: 8 } }),
    get documentTop() { return 100 - scrollDOM.scrollTop; },
    lineBlockAt: (from: number) => ({ from, top: sceneAtPosition(stops, from) * 1400 }),
    lineBlockAtHeight: (height: number) => ({ from: stops[Math.min(2, Math.floor(height / 1400))].from }),
    requestMeasure: (request: { read: (view: unknown) => unknown; write: (value: unknown) => void }) => request.write(request.read(view)),
  };
  const onNavigate = vi.fn();
  const rail = new Rail(view as unknown as EditorView, onNavigate);
  const control = dom.querySelector<HTMLElement>('[aria-label="Rail"]')!;
  control.querySelector<HTMLElement>(".editor-rail-track")!.getBoundingClientRect = () => new DOMRect(0, 100, 10, 400);
  let captured = false;
  control.setPointerCapture = () => { captured = true; };
  control.hasPointerCapture = () => captured;
  control.releasePointerCapture = () => { captured = false; control.dispatchEvent(new Event("lostpointercapture")); };
  const scroll = (top: number, user = true) => {
    if (user) scrollDOM.dispatchEvent(new Event("touchstart"));
    scrollDOM.scrollTop = top; scrollDOM.dispatchEvent(new Event("scroll"));
  };
  const pointer = (type: string, y: number) => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, { pointerId: 1, clientY: y, button: 0 });
    control.dispatchEvent(event);
    return event;
  };
  cleanups.push(() => { rail.destroy(); dom.remove(); });
  return { rail, control, view, onNavigate, scroll, pointer };
}

describe("Rail scene stops", () => {
  it("uses real scene headings, source offsets and explicit scene numbers", () => {
    const stops = sceneStops(source);
    expect(stops.map((stop) => stop.title)).toEqual(["INT. HOUSE - DAY", "EXT. GARDEN - NIGHT", "INT. CAR - DAY"]);
    expect(stops.map((stop) => stop.number)).toEqual(["2A", "2", "3"]);
    expect(source.slice(stops[1].from)).toMatch(/^\.EXT/);
    expect(sceneStops("# A section\n\nAction only.")).toEqual([]);
  });
  it("maps drag positions and document positions to scene boundaries", () => {
    const stops = sceneStops(source);
    expect(sceneAtPosition(stops, 0)).toBe(0);
    expect(sceneAtPosition(stops, stops[1].from - 1)).toBe(0);
    expect(sceneAtPosition(stops, stops[1].from)).toBe(1);
    expect(sceneAtPosition(stops, source.length)).toBe(2);
    expect([-1, 0, .5, 1, 3].map((ratio) => sceneAtRatio(ratio, 3))).toEqual([0, 0, 1, 2, 2]);
    expect(sceneAtRatio(1, 1)).toBe(0);
  });
});

describe("Rail touch navigation", () => {
  it("mounts in the real editor and cleans up when the editor is destroyed", () => {
    const parent = document.createElement("div");
    document.body.append(parent);
    const view = new EditorView({ parent, state: EditorState.create({ doc: source, extensions: [rail(vi.fn())] }) });
    try {
      expect(parent.querySelector('[aria-label="Rail"]')).not.toBeNull();
      expect(parent.querySelectorAll(".editor-rail-tick")).toHaveLength(3);
      view.dispatch({ changes: { from: 0, insert: "\n" } });
      expect(view.state.doc.toString()).toBe(`\n${source}`);
    } finally { view.destroy(); parent.remove(); }
    expect(parent.querySelector('[aria-label="Rail"]')).toBeNull();
  });
  it("appears after a page of user scrolling, ignores automatic scrolling and hides when idle", () => {
    const page = mountRail();
    expect(page.control.getAttribute("aria-hidden")).toBe("true");
    page.scroll(300, false);
    expect(page.control.getAttribute("aria-hidden")).toBe("true");
    page.scroll(550);
    expect(page.control.getAttribute("aria-hidden")).toBe("true");
    page.scroll(850);
    expect(page.control.getAttribute("aria-hidden")).toBe("false");
    expect(page.control.querySelectorAll(".editor-rail-tick")).toHaveLength(3);
    vi.advanceTimersByTime(1801);
    expect(page.control.getAttribute("aria-hidden")).toBe("true");
  });
  it("scrubs quickly to the latest scene, settles smoothly after release and preserves selection and text", () => {
    const page = mountRail();
    const state = page.view.state;
    page.scroll(600);
    expect(page.pointer("pointerdown", 300).defaultPrevented).toBe(true);
    vi.advanceTimersByTime(32);
    expect(page.view.scrollDOM.scrollTop).toBeGreaterThan(600);
    page.pointer("pointermove", 500);
    page.pointer("pointerup", 500);
    vi.advanceTimersByTime(600);
    expect(page.view.scrollDOM.scrollTop).toBeCloseTo(2675, 0);
    expect(page.control.getAttribute("aria-valuenow")).toBe("3");
    expect(page.control.textContent).toContain("INT. CAR - DAY");
    expect(page.onNavigate).toHaveBeenCalledOnce();
    expect(page.view.state).toBe(state);
  });
  it("cancels motion on touch cancellation and refuses to interrupt IME", () => {
    const page = mountRail();
    page.scroll(600);
    page.view.composing = true;
    page.pointer("pointerdown", 500);
    expect(page.onNavigate).not.toHaveBeenCalled();
    page.view.composing = false;
    page.pointer("pointerdown", 500);
    vi.advanceTimersByTime(32);
    page.pointer("pointercancel", 500);
    const top = page.view.scrollDOM.scrollTop;
    vi.advanceTimersByTime(400);
    expect(page.view.scrollDOM.scrollTop).toBe(top);
  });
  it("honors reduced motion and refuses a second finger during a drag", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const page = mountRail();
    page.scroll(600);
    page.pointer("pointerdown", 500);
    const second = new Event("pointerdown", { cancelable: true });
    Object.assign(second, { pointerId: 2, clientY: 100, button: 0 });
    page.control.dispatchEvent(second);
    vi.advanceTimersByTime(16);
    expect(page.view.scrollDOM.scrollTop).toBe(2675);
    expect(page.onNavigate).toHaveBeenCalledOnce();
  });
  it("rebuilds scene stops after edits and hides while writing", () => {
    const page = mountRail();
    page.scroll(600);
    page.view.state = EditorState.create({ doc: "INT. NEW - DAY" });
    page.rail.update({ docChanged: true } as ViewUpdate);
    expect(page.control.getAttribute("aria-hidden")).toBe("true");
    vi.advanceTimersByTime(180);
    expect(page.control.querySelectorAll(".editor-rail-tick")).toHaveLength(1);
    expect(page.control.getAttribute("aria-valuemax")).toBe("1");
  });
});


describe("Rail page navigation", () => {
  it("maps exact one-based Rust page boundaries while excluding the title page", () => {
    const starts = pageStops(source, { source, breaks: [3, 9, 13], hasTitlePage: true });
    expect(starts.map((stop) => stop.number)).toEqual(["1", "2", "3"]);
    expect(source.slice(starts[0].from)).toMatch(/^INT\. HOUSE/);
    expect(source.slice(starts[1].from)).toMatch(/^\.EXT/);
    expect(source.slice(starts[2].from)).toMatch(/^INT\. CAR/);
    expect(pageStops("Action.", { source: "Action.", breaks: [], hasTitlePage: false })).toEqual([{ from: 0, number: "1", title: "Page 1" }]);
    expect(pageStops(source, null)).toEqual([]);
    expect(pageStops(source, { source: "Old revision", breaks: [3], hasTitlePage: false })).toEqual([]);
  });
  it("switches live between scene and page modes and invalidates stale layouts", () => {
    const parent = document.createElement("div"); document.body.append(parent);
    const view = new EditorView({ parent, state: EditorState.create({ doc: source, extensions: [rail(vi.fn())] }) });
    try {
      const control = parent.querySelector<HTMLElement>('[aria-label="Rail"]')!;
      const selection = view.state.selection;
      view.dispatch({ effects: railPaginationEffect.of({ source, breaks: [3, 13], hasTitlePage: true }) });
      expect(parent.querySelectorAll(".editor-rail-tick")).toHaveLength(3);
      view.dispatch({ effects: railBehaviourEffect.of("page") });
      expect(control.dataset.behaviour).toBe("page");
      expect(parent.querySelectorAll(".editor-rail-tick")).toHaveLength(2);
      expect(control.getAttribute("aria-valuemax")).toBe("2");
      expect(view.state.selection).toBe(selection);
      view.dispatch({ effects: railPaginationEffect.of(null) });
      expect(parent.querySelectorAll(".editor-rail-tick")).toHaveLength(0);
      view.dispatch({ effects: railBehaviourEffect.of("scene") });
      expect(parent.querySelectorAll(".editor-rail-tick")).toHaveLength(3);
      view.dispatch({ effects: [railBehaviourEffect.of("page"), railPaginationEffect.of({ source, breaks: [3, 13], hasTitlePage: true })] });
      view.dispatch({ changes: { from: 0, insert: "New line\n" } });
      expect(parent.querySelectorAll(".editor-rail-tick")).toHaveLength(0);
      expect(control.getAttribute("aria-hidden")).toBe("true");
    } finally { view.destroy(); parent.remove(); }
  });
  it("scrubs to page starts without moving the caret, focus or changing text", () => {
    const page = mountRail();
    const state = page.view.state;
    const transaction = state.update({ effects: [railBehaviourEffect.of("page"), railPaginationEffect.of({ source, breaks: [3, 9, 13], hasTitlePage: true })] });
    page.rail.update({ docChanged: false, transactions: [transaction] } as unknown as ViewUpdate);
    page.scroll(600);
    page.pointer("pointerdown", 500);
    page.pointer("pointerup", 500);
    vi.advanceTimersByTime(600);
    expect(page.view.scrollDOM.scrollTop).toBeCloseTo(2675, 0);
    expect(page.control.getAttribute("aria-valuetext")).toBe("Page 3 of 3");
    expect(page.control.textContent).toContain("Page 3 / 3");
    expect(page.view.state).toBe(state);
    expect(page.onNavigate).toHaveBeenCalledOnce();
  });
});
