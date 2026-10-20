import { act } from "react";
import { createRoot } from "react-dom/client";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { history } from "@codemirror/commands";
import { afterEach, describe, expect, it, vi } from "vitest";
import { lineTypesField } from "../../editor/fountainSyntax";
import { SceneNavigatorPage } from "./SceneNavigatorPage";
import { createNavigatorSession } from "./useNavigatorOutline";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no text layout; CodeMirror reads these APIs in its measurement frame.
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 0, 0);

const text = "# Act One\n\nINT. HOUSE - DAY #2A# [[color red]] [[storyline A, B]]\n= Find the key\n\nMAYA\nHello.\n\n## Sequence\n\nEXT. ROAD - NIGHT [[color blue]] [[storyline B]]\n\nRun away.\n\n# Act Two\n\nINT. OFFICE - DAY\n\nWait.";
const cleanups: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
  vi.unstubAllGlobals();
});

async function mountPage(source = text, session = createNavigatorSession()) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const onClose = vi.fn();
  const onNavigate = vi.fn();
  let current = source;
  const editor = new EditorView({ state: EditorState.create({ doc: source,
    selection: { anchor: Math.max(0, source.indexOf("Hello.")) }, extensions: [history(), lineTypesField, EditorView.updateListener.of((update) => {
      if (update.docChanged) { current = update.state.doc.toString(); renderPage(); }
    })],
  }) });
  const renderPage = () => root.render(<SceneNavigatorPage title="Draft" source={current} editor={editor} session={session} onClose={onClose} onNavigate={onNavigate} />);
  await act(async () => renderPage());
  cleanups.push(async () => { await act(async () => root.unmount()); editor.destroy(); container.remove(); });
  const clickLabel = async (label: string) => {
    const button = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find((button) => button.getAttribute("aria-label") === label || button.textContent?.trim() === label);
    expect(button, `button: ${label}`).toBeDefined();
    await act(async () => button!.click());
  };
  const titles = () => Array.from(container.querySelectorAll("[data-nav-main]")).map((button) => button.querySelector(".navigator-row-title")?.textContent);
  return { container, editor, onClose, onNavigate, session, clickLabel, titles };
}

describe("full-screen Scene Navigator", () => {
  it("renders desktop row details, enables synopsis display and collapses sections in the list", async () => {
    const page = await mountPage();
    expect(page.container.querySelector('[role="dialog"]')?.classList.contains("scene-navigator-page")).toBe(true);
    expect(page.container.querySelector(".navigator-scene-number")?.textContent).toBe("2A");
    expect(page.container.querySelector(".navigator-storylines")?.textContent).toBe("AB");
    expect(page.container.querySelector(".navigator-synopsis")).toBeNull();
    await page.clickLabel("Navigator display options");
    expect(page.container.textContent).not.toContain("Expand all");
    expect(page.container.textContent).not.toContain("Collapse all");
    await page.clickLabel("Synopses");
    await page.clickLabel("Close Display options");
    expect(page.container.querySelector(".navigator-synopsis")?.textContent).toBe("Find the key");
    await page.clickLabel("Collapse Act One");
    expect(page.titles()).toEqual(["Act One", "Act Two", "INT. OFFICE - DAY"]);
    await page.clickLabel("Expand Act One");
    expect(page.titles()).toContain("EXT. ROAD - NIGHT");
    const scene = page.container.querySelector<HTMLButtonElement>("[data-nav-main] .navigator-row-title")!;
    await act(async () => scene.click());
    expect(page.onNavigate).toHaveBeenCalledWith(0);
    expect(page.editor.state.doc.toString()).toBe(text);
  });

  it("filters by color and storyline with counts, keeping the list scroll position", async () => {
    const page = await mountPage();
    const list = page.container.querySelector<HTMLElement>(".navigator-list")!;
    list.scrollTop = 123;
    await act(async () => list.dispatchEvent(new Event("scroll")));
    await page.clickLabel("Filter outline");
    const red = Array.from(page.container.querySelectorAll<HTMLButtonElement>(".navigator-choice-group button")).find((button) => button.textContent === "red1")!;
    await act(async () => red.click());
    const storyline = Array.from(page.container.querySelectorAll<HTMLButtonElement>(".navigator-choice-group button")).find((button) => button.textContent === "B2")!;
    await act(async () => storyline.click());
    await page.clickLabel("Close Filter outline");
    expect(page.titles()).toContain("INT. HOUSE - DAY");
    expect(page.titles()).not.toContain("EXT. ROAD - NIGHT");
    expect(list.scrollTop).toBe(123);
    expect(page.session.options.color).toBe("red");
    expect(page.session.options.storyline).toBe("B");
    expect(page.container.querySelector(".navigator-filter-button")?.textContent).toContain("2");
    expect(page.editor.state.doc.toString()).toBe(text);
  });

  it("searches headings, clears search, and shows a helpful empty result", async () => {
    const page = await mountPage();
    const input = page.container.querySelector<HTMLInputElement>('input[type="search"]')!;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => { setValue.call(input, "ROAD"); input.dispatchEvent(new Event("input", { bubbles: true })); });
    expect(page.titles()).toEqual(["EXT. ROAD - NIGHT"]);
    await act(async () => { setValue.call(input, "missing"); input.dispatchEvent(new Event("input", { bubbles: true })); });
    expect(page.container.textContent).toContain("No matching outline items");
    await page.clickLabel("Clear search");
    expect(page.titles()).toContain("INT. HOUSE - DAY");
  });

  it("copies the original Fountain scene including its metadata and dialogue", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const page = await mountPage();
    await page.clickLabel("Actions for INT. HOUSE - DAY");
    await page.clickLabel("Copy scene");
    expect(writeText).toHaveBeenCalledWith("INT. HOUSE - DAY #2A# [[color red]] [[storyline A, B]]\n= Find the key\n\nMAYA\nHello.\n\n");
    expect(page.editor.state.doc.toString()).toBe(text);
    expect(page.container.textContent).toContain("Scene copied");
  });

  it("moves a scene using the accessible Move action and undoes it in one step", async () => {
    const page = await mountPage();
    const before = page.editor.state.selection;
    await page.clickLabel("Actions for INT. HOUSE - DAY");
    await page.clickLabel("Move scene…");
    const destination = Array.from(page.container.querySelectorAll<HTMLButtonElement>(".navigator-destinations button")).find((button) => button.textContent === "Act Two")!;
    await act(async () => destination.click());
    await page.clickLabel("Move here");
    const moved = page.editor.state.doc.toString();
    expect(moved.indexOf("# Act Two")).toBeLessThan(moved.indexOf("INT. HOUSE"));
    expect(page.editor.state.doc.lineAt(page.editor.state.selection.main.head).text).toBe("Hello.");
    await page.clickLabel("Undo");
    expect(page.editor.state.doc.toString()).toBe(text);
    expect(page.editor.state.selection.eq(before)).toBe(true);
    await page.clickLabel("Redo");
    expect(page.editor.state.doc.toString()).toBe(moved);
  });

  it("rejects a move if its document changed after the action menu opened", async () => {
    const page = await mountPage();
    await page.clickLabel("Actions for INT. HOUSE - DAY");
    await page.clickLabel("Move scene…");
    await act(async () => page.editor.dispatch({ changes: { from: page.editor.state.doc.length, insert: "\n\nNew action." } }));
    await page.clickLabel("Move here");
    expect(page.editor.state.doc.toString()).toBe(text + "\n\nNew action.");
    expect(page.container.textContent).toContain("The document changed");
  });

  it("keeps keyboard focus inside an options panel and closes it before the full page", async () => {
    const page = await mountPage();
    await page.clickLabel("Navigator display options");
    const close = page.container.querySelector<HTMLButtonElement>('[aria-label="Close Display options"]')!;
    expect(document.activeElement).toBe(close);
    await act(async () => close.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true })));
    expect(document.activeElement?.textContent).toBe("Storylines");
    await act(async () => document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true })));
    expect(document.activeElement).toBe(close);
    await act(async () => close.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })));
    expect(page.container.querySelector(".navigator-panel")).toBeNull();
    expect(page.onClose).not.toHaveBeenCalled();
  });

  it("supports keyboard selection, collapse, jump, and Back closing the current panel first", async () => {
    const page = await mountPage();
    const selected = page.container.querySelector<HTMLElement>('[role="treeitem"][aria-selected="true"]')!;
    await act(async () => selected.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })));
    const section = page.container.querySelector<HTMLElement>('[role="treeitem"][aria-selected="true"]')!;
    expect(section.getAttribute("aria-label")).toBe("Act One");
    await act(async () => section.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true })));
    expect(page.titles()).not.toContain("EXT. ROAD - NIGHT");
    await act(async () => section.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(page.onNavigate).toHaveBeenCalledWith(0);
    await page.clickLabel("Using Navigator");
    await act(async () => window.dispatchEvent(new Event("actone:navigator-back", { cancelable: true })));
    expect(page.onClose).not.toHaveBeenCalled();
    expect(page.container.querySelector(".navigator-panel")).toBeNull();
    await act(async () => window.dispatchEvent(new Event("actone:navigator-back", { cancelable: true })));
    expect(page.onClose).toHaveBeenCalledOnce();
  });
});
