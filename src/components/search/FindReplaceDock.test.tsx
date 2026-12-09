import { act } from "react";
import { createRoot } from "react-dom/client";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { history, undo } from "@codemirror/commands";
import { getSearchQuery, search, SearchQuery, setSearchQuery } from "@codemirror/search";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FindReplaceControls, scanMatches } from "./FindReplaceDock";
import { ActionDock } from "../ActionDock";
import { searchHighlightPlugin, visibleSearchRanges } from "./searchHighlights";

// @ts-expect-error React 19 test flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// jsdom has no text layout; CodeMirror's asynchronous measurement needs these APIs.
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();
const cleanups: (() => Promise<void>)[] = [];
afterEach(async () => { for (const cleanup of cleanups.splice(0)) await cleanup(); });

async function settle() { await act(async () => { await new Promise((resolve) => setTimeout(resolve, 160)); }); }
async function mount(doc = "Bob bobby BOB Bob.", selected?: { anchor: number; head: number }, keyboardVisible = true) {
  const editorHost = document.createElement("div");
  const host = document.createElement("div");
  document.body.append(editorHost, host);
  const editor = new EditorView({ parent: editorHost, state: EditorState.create({ doc, selection: selected, extensions: [history()] }) });
  const onClose = vi.fn();
  const root = createRoot(host);
  await act(async () => root.render(<ActionDock content={<FindReplaceControls editor={editor} keyboardVisible={keyboardVisible} onClose={onClose} />} />));
  const unmount = async () => { await act(async () => root.unmount()); editor.destroy(); host.remove(); editorHost.remove(); };
  cleanups.push(unmount);
  const button = (label: string) => Array.from(host.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input[role="switch"]')).find((node) => node.getAttribute("aria-label") === label || node.textContent?.trim() === label)!;
  const click = async (label: string) => { expect(button(label)).toBeDefined(); await act(async () => button(label).click()); };
  const input = (label: string) => host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
  const edit = async (label: string, text: string) => {
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(label), text);
      input(label).dispatchEvent(new Event("input", { bubbles: true }));
    });
  };
  return { host, editor, onClose, button, click, input, edit, unmountDock: async () => { await act(async () => root.unmount()); } };
}

describe("Find and expandable Replace dock", () => {
  it("extends the same dock with Replace, retaining the tier for animation and excluding it from focus when collapsed", async () => {
    const dock = await mount("Bob Bob");
    const findDock = dock.host.querySelector("nav.editor-bottom-dock");
    const replaceTier = dock.host.querySelector('[aria-label="Replace controls"]')!;
    expect(replaceTier.hasAttribute("inert")).toBe(true);
    expect(dock.host.querySelectorAll("nav.editor-bottom-dock")).toHaveLength(1);
    await dock.edit("Find in screenplay", "Bob"); await settle();
    await dock.click("Toggle replace");
    expect(dock.host.querySelector("nav.editor-bottom-dock")).toBe(findDock);
    expect(dock.host.querySelectorAll("nav.editor-bottom-dock")).toHaveLength(1);
    expect(replaceTier.hasAttribute("inert")).toBe(false);
    expect(findDock?.contains(dock.input("Replace with"))).toBe(true);
    await dock.click("Replace all (2)");
    expect(dock.host.querySelector('[aria-label="Replace controls"]')).toBe(replaceTier);
    expect(dock.input("Replace with")).toBeNull();
    await dock.click("Cancel");
    expect(dock.input("Replace with")).not.toBeNull();
    await act(async () => dock.input("Replace with").focus());
    await dock.click("Toggle replace");
    expect(document.activeElement).toBe(dock.input("Find in screenplay"));
    expect(replaceTier.hasAttribute("inert")).toBe(true);
    expect(replaceTier.getAttribute("aria-hidden")).toBe("true");
    expect(dock.host.querySelectorAll("nav.editor-bottom-dock")).toHaveLength(1);
    await dock.click("Search options"); await dock.click("Close find and replace");
    expect(dock.onClose).toHaveBeenCalledOnce();
  });
  it("finds literal text, navigates with wrapping, preserves focus, and refines matches", async () => {
    const dock = await mount();
    expect(dock.input("Replace with").closest("[inert]")).not.toBeNull();
    await dock.edit("Find in screenplay", "Bob"); await settle();
    expect(dock.host.textContent).toContain("1 of 4");
    await dock.click("Previous match");
    expect(dock.host.textContent).toContain("4 of 4");
    await dock.click("Next match");
    expect(dock.host.textContent).toContain("1 of 4");
    expect(document.activeElement).toBe(dock.input("Find in screenplay"));
    await dock.click("Search options"); await dock.click("Whole word"); await settle();
    expect(dock.host.textContent).toContain("1 of 3");
    await dock.click("Match case"); await settle();
    expect(dock.host.textContent).toContain("1 of 2");
    await dock.edit("Find in screenplay", ".*"); await settle();
    expect(dock.host.textContent).toContain("No matches");
    await dock.edit("Find in screenplay", "."); await settle();
    await dock.click("Whole word"); await settle();
    expect(dock.host.textContent).toContain("1 of 1");
    await dock.click("Search options");
    expect(dock.editor.state.doc.toString()).toBe("Bob bobby BOB Bob.");
  });

  it("prefills selected text, retains collapsed replacement, replaces then advances, and supports empty deletion", async () => {
    const dock = await mount("Bob Bob Bob", { anchor: 0, head: 3 }); await settle();
    expect(dock.input("Find in screenplay").value).toBe("Bob");
    await dock.click("Toggle replace");
    await dock.edit("Replace with", "Ann");
    await dock.click("Toggle replace"); await dock.click("Toggle replace");
    expect(dock.input("Replace with").value).toBe("Ann");
    await dock.click("Replace next"); await settle();
    expect(dock.editor.state.doc.toString()).toBe("Ann Bob Bob");
    expect(dock.editor.state.selection.main.from).toBe(4);
    await dock.edit("Replace with", ""); await dock.click("Replace next"); await settle();
    expect(dock.editor.state.doc.toString()).toBe("Ann  Bob");
    expect(dock.editor.state.selection.main.from).toBe(5);
  });

  it("confirms bulk edits and isolates them as one undo step from prior typing", async () => {
    const dock = await mount("Bob Bob");
    await act(async () => dock.editor.dispatch({ changes: { from: 7, insert: "!" }, userEvent: "input.type" }));
    await dock.edit("Find in screenplay", "Bob"); await settle();
    await dock.click("Toggle replace"); await dock.edit("Replace with", "$&");
    await dock.click("Replace all (2)");
    expect(dock.editor.state.doc.toString()).toBe("Bob Bob!");
    expect(dock.host.querySelector('[aria-label="Confirm replace all"]')?.textContent).toContain("Bob with $&");
    await dock.click("Replace all"); await settle();
    expect(dock.editor.state.doc.toString()).toBe("$& $&!");
    expect(dock.host.textContent).toContain("2 replacements");
    await dock.click("Undo"); await settle();
    expect(dock.editor.state.doc.toString()).toBe("Bob Bob!");
    await act(async () => { undo(dock.editor); });
    expect(dock.editor.state.doc.toString()).toBe("Bob Bob");
  });

  it("rejects stale matches and invalidates bulk confirmation when the screenplay changes", async () => {
    const dock = await mount("Bob Bob");
    await dock.edit("Find in screenplay", "Bob"); await settle();
    await dock.click("Toggle replace"); await dock.edit("Replace with", "Ann");
    await dock.click("Replace all (2)");
    const confirm = dock.button("Replace all");
    await act(async () => {
      dock.editor.dispatch({ changes: { from: 0, to: 3, insert: "Sam" } });
      dock.button("Next match").click();
      confirm.click();
    });
    expect(dock.editor.state.doc.toString()).toBe("Sam Bob");
    expect(dock.host.querySelector('[aria-label="Confirm replace all"]')).toBeNull();
    await settle();
    expect(dock.host.textContent).toContain("1 match");
  });

  it("protects composition and handles Back through options, input focus, then closing", async () => {
    const dock = await mount("Bob Bob");
    await dock.edit("Find in screenplay", "Bob"); await settle();
    await dock.click("Toggle replace"); await dock.edit("Replace with", "Ann");
    await act(async () => dock.input("Replace with").dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true })));
    await dock.click("Replace next");
    expect(dock.editor.state.doc.toString()).toBe("Bob Bob");
    await act(async () => dock.input("Replace with").dispatchEvent(new CompositionEvent("compositionend", { bubbles: true })));
    await settle();
    await dock.click("Search options");
    const back = async () => { await act(async () => { expect(window.dispatchEvent(new CustomEvent("actone:back-pressed", { cancelable: true }))).toBe(false); }); };
    await back(); expect(dock.host.querySelector('[aria-label="Search options"][role="group"]')).toBeNull();
    await back(); expect(dock.onClose).not.toHaveBeenCalled();
    await back(); expect(dock.onClose).toHaveBeenCalledOnce();
  });

  it("cancels obsolete scans and matches Indic whole words", async () => {
    const state = EditorState.create({ doc: "தமிழ் தமிழ்\nதமிழகம்" });
    const publish = vi.fn();
    const cancel = scanMatches(state, new SearchQuery({ search: "தமிழ்", wholeWord: true, literal: true }), publish);
    cancel(); await settle(); expect(publish).not.toHaveBeenCalled();
    scanMatches(state, new SearchQuery({ search: "தமிழ்", wholeWord: true, literal: true }), publish);
    await settle(); expect(publish.mock.calls[0][0]).toHaveLength(2);
  });

  it("closes on Back when Android has already hidden the keyboard", async () => {
    const dock = await mount("Bob", undefined, false);
    expect(document.activeElement).toBe(dock.input("Find in screenplay"));
    await act(async () => { window.dispatchEvent(new CustomEvent("actone:back-pressed", { cancelable: true })); });
    expect(dock.onClose).toHaveBeenCalledOnce();
  });

  it("finds matches across scan batches and highlights the same normalized ranges as desktop", async () => {
    const state = EditorState.create({ doc: "x".repeat(4095) + "CAFÉ" + "x".repeat(4100) + "Cafe\u0301", extensions: [search()] });
    const query = new SearchQuery({ search: "café", literal: true });
    const publish = vi.fn();
    scanMatches(state, query, publish);
    await settle();
    expect(publish.mock.calls[0][0]).toEqual([{ from: 4095, to: 4099 }, { from: 8199, to: 8204 }]);
    const searched = state.update({ effects: setSearchQuery.of(query) }).state;
    expect(visibleSearchRanges(searched, [{ from: 4096, to: 4097 }, { from: 8200, to: 8204 }])).toEqual(publish.mock.calls[0][0]);
  });

  it("clears search highlights on unmount without changing text or selection", async () => {
    const dock = await mount("Bob Bob");
    await dock.edit("Find in screenplay", "Bob"); await settle();
    expect(getSearchQuery(dock.editor.state).search).toBe("Bob");
    const selected = dock.editor.state.selection;
    await dock.unmountDock();
    expect(dock.editor.plugin(searchHighlightPlugin)).toBeNull();
    expect(dock.editor.dom.classList.contains("find-dock-editor")).toBe(false);
    expect(dock.editor.state.doc.toString()).toBe("Bob Bob");
    expect(dock.editor.state.selection.eq(selected)).toBe(true);
  });
});
