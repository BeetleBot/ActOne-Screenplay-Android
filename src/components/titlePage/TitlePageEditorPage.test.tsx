import { act } from "react";
import { createRoot } from "react-dom/client";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { history, undo, redo } from "@codemirror/commands";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TitlePageEditorPage } from "./TitlePageEditorPage";
import { applyTitlePage, buildTitlePage, extractTitlePage } from "./titlePageModel";
import { newProject, updateProjectText, projectBytes, openProject } from "../../document/project";
import { handleMockActoneInvoke } from "../../test/mockNativeActone";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: (cmd: string, args: Record<string, unknown>) => handleMockActoneInvoke(cmd, args),
}));

beforeEach(() => {
  (window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
});

afterEach(() => {
  delete (window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

// @ts-expect-error React testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();
const cleanup: (() => Promise<void>)[] = [];
afterEach(async () => { for (const dispose of cleanup.splice(0)) await dispose(); });
const body = "INT. ROOM - DAY\n\n  Bob enters.\n\n[[marker blue: Beat]]\n\nEXT. ROAD - NIGHT\n";

async function mount(source: string) {
  const editorHost = document.createElement("div");
  const host = document.createElement("div"); document.body.append(editorHost, host);
  const view = new EditorView({ parent: editorHost, state: EditorState.create({ doc: source, extensions: [history()], selection: { anchor: source.indexOf("Bob") >= 0 ? source.indexOf("Bob") : 0 } }) });
  const onClose = vi.fn();
  const root = createRoot(host);
  await act(async () => root.render(<TitlePageEditorPage editor={view} onClose={onClose} />));
  cleanup.push(async () => { await act(async () => root.unmount()); view.destroy(); editorHost.remove(); host.remove(); });
  const click = async (label: string) => {
    const button = Array.from(host.querySelectorAll<HTMLButtonElement>("button")).find((item) => item.getAttribute("aria-label") === label || item.textContent?.trim() === label)!;
    expect(button).toBeDefined(); await act(async () => button.click());
  };
  const edit = async (label: string, text: string) => {
    const input = host.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[aria-label="${label}"]`)!;
    const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(prototype, "value")!.set!;
    await act(async () => { setter.call(input, text); input.dispatchEvent(new Event("input", { bubbles: true })); });
  };
  return { host, view, onClose, click, edit };
}

describe("mobile Title Page editor", () => {
  it("prefills all desktop fields and edits an existing title page without changing the body or custom metadata", async () => {
    const header = "Title: Old Film\nAuthor: Writer\nCredit: Written by\nSource: A story\nNotes: Keep this\nContact:\n  Agent\n  agent@example.com\nDraft date: 2026-10-22\nCopyright: My Studio\n\n";
    const page = await mount(header + body);
    for (const [label, value] of [["Title", "Old Film"], ["Author", "Writer"], ["Credit", "Written by"], ["Source", "A story"], ["Notes", "Keep this"], ["Contact", "Agent\nagent@example.com"], ["Draft Date", "2026-10-22"]]) {
      expect(page.host.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)!.value).toBe(value);
    }
    expect(page.host.querySelector('[role="tab"]')).toBeNull();
    expect(page.host.textContent).not.toContain("Raw");
    await page.edit("Title", "New Film தமிழ்");
    expect(page.view.state.doc.toString()).toBe(header + body);
    await page.click("Apply Changes");
    const updated = page.view.state.doc.toString();
    expect(extractTitlePage(updated).fields).toMatchObject({ title: "New Film தமிழ்", copyright: "My Studio" });
    expect(extractTitlePage(updated).body).toBe(body);
    expect(page.view.state.sliceDoc(page.view.state.selection.main.head, page.view.state.selection.main.head + 3)).toBe("Bob");
    expect(page.onClose).toHaveBeenCalledOnce();
    undo(page.view);
    expect(page.view.state.doc.toString()).toBe(header + body);
    redo(page.view);
    expect(page.view.state.doc.toString()).toBe(updated);
    const reopened = await openProject(await projectBytes(updateProjectText(newProject(), updated, 0)), "Film.actone");
    expect(extractTitlePage(reopened.bundle.scripts[0].content).fields.title).toBe("New Film தமிழ்");
  });

  it("creates a title page above the first scene and can clear it in one undoable operation", async () => {
    const page = await mount(body);
    await page.edit("Title", "Film"); await page.edit("Author", "Writer");
    await page.click("Apply Changes");
    expect(page.view.state.doc.toString()).toBe(`Title: Film\nAuthor: Writer\n\n${body}`);
    expect(applyTitlePage(page.view, {})).toBe(true);
    expect(page.view.state.doc.toString()).toBe(body);
    undo(page.view);
    expect(extractTitlePage(page.view.state.doc.toString()).fields.title).toBe("Film");
  });

  it("prefills desktop aliases and cancels edits on Android Back", async () => {
    const original = `Title: Film\nAuthors: Jane and John\nCredits: Written by\nDate: Today\n\n${body}`;
    const page = await mount(original);
    expect(page.host.querySelector<HTMLInputElement>('[aria-label="Author"]')!.value).toBe("Jane and John");
    expect(page.host.querySelector<HTMLInputElement>('[aria-label="Draft Date"]')!.value).toBe("Today");
    await page.edit("Author", "Changed");
    await act(async () => window.dispatchEvent(new Event("actone:back-pressed", { cancelable: true })));
    expect(page.onClose).toHaveBeenCalledOnce();
    expect(page.view.state.doc.toString()).toBe(original);
  });

  it("clears the form without touching source until applied and refuses invalid field breaks", async () => {
    const original = `Title: Film\n\n${body}`;
    const page = await mount(original);
    await page.click("Clear Title Page");
    expect(page.host.querySelector<HTMLInputElement>('[aria-label="Title"]')!.value).toBe("");
    expect(page.view.state.doc.toString()).toBe(original);
    await page.edit("Notes", "First\n\nSecond");
    await page.click("Apply Changes");
    expect(page.host.querySelector('[role="alert"]')).not.toBeNull();
    expect(page.view.state.doc.toString()).toBe(original);
    await page.click("Clear Title Page"); await page.click("Apply Changes");
    expect(page.view.state.doc.toString()).toBe(body);
  });

  it("does not mistake screenplay transitions or first headings for metadata", () => {
    for (const script of [body, "CUT TO:\n\n" + body, "FADE IN:\n\n" + body]) expect(extractTitlePage(script)).toMatchObject({ header: "", body: script, fields: {} });
    expect(buildTitlePage({ title: "Film", contact: "Agent\nEmail", studio: "Studio" })).toBe("Title: Film\nContact: Agent\n  Email\nStudio: Studio\n\n");
  });
});
