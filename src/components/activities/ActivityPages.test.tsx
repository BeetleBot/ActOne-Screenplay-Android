import { act } from "react";
import { createRoot } from "react-dom/client";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { history } from "@codemirror/commands";
import { afterEach, describe, expect, it, vi } from "vitest";
import { newProject, updateProjectText } from "../../document/project";
import { ActivityPages } from "./ActivityPages";
import { parkingEffect, parkingField, parkingHistory, readNotepad, readParking, readTasks, updateActivityData, type ActivityPage, type ParkedItem } from "./activityModel";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();
const cleanups: (() => Promise<void>)[] = [];
afterEach(async () => { for (const cleanup of cleanups.splice(0)) await cleanup(); });

async function mountPage(page: ActivityPage, text = "INT. ROOM - DAY\n\nWriting stays here.", initial: ParkedItem[] = []) {
  let project = updateActivityData(updateProjectText(newProject(), text, 0), "parking", initial);
  const onNavigate = vi.fn();
  const onClose = vi.fn();
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const editor = new EditorView({ state: EditorState.create({ doc: text, extensions: [history(), parkingHistory(initial), EditorView.updateListener.of((update) => {
    const parkingChanged = update.transactions.some((transaction) => transaction.effects.some((effect) => effect.is(parkingEffect)));
    if (parkingChanged) project = updateActivityData(project, "parking", update.state.field(parkingField));
    if (update.docChanged) project = updateProjectText(project, update.state.doc.toString(), update.state.selection.main.head);
    if (parkingChanged || update.docChanged) renderPage();
  })] }) });
  const renderPage = () => root.render(<ActivityPages page={page} title="Draft" source={project.bundle.scripts[0].content}
    notepad={readNotepad(project)} parking={readParking(project)} editor={editor} saveStatus="Saved to file"
    tasks={readTasks(project)} onTasksChange={(tasks) => { project = updateActivityData(project, "todos", tasks); renderPage(); }}
    onNotepadChange={(value) => { project = updateActivityData(project, "notepad", value); renderPage(); }} onNavigate={onNavigate} onClose={onClose} />);
  await act(async () => renderPage());
  cleanups.push(async () => { await act(async () => root.unmount()); editor.destroy(); container.remove(); });
  const click = async (label: string) => {
    const button = Array.from(container.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input[role="switch"]')).find((item) => item.getAttribute("aria-label") === label || item.textContent?.trim() === label)!;
    expect(button, label).toBeDefined();
    await act(async () => button.click());
  };
  return { container, editor, getProject: () => project, onNavigate, onClose, click };
}

describe("active activity pages", () => {
  it("adds, completes, collapses, reopens and deletes tasks without changing the screenplay", async () => {
    const page = await mountPage("tasks");
    const input = page.container.querySelector<HTMLInputElement>('[aria-label="New task"]')!;
    const add = page.container.querySelector<HTMLButtonElement>('[aria-label="Add task"]')!;
    expect(add.disabled).toBe(true);
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => { setter.call(input, "  Rewrite opening தமிழ்  "); input.dispatchEvent(new Event("input", { bubbles: true })); });
    await page.click("Add task");
    const task = readTasks(page.getProject())[0];
    expect(task).toMatchObject({ text: "Rewrite opening தமிழ்", completed: false });
    expect(input.value).toBe("");
    await page.click(task.text);
    expect(readTasks(page.getProject())[0]).toMatchObject({ completed: true, completedAt: expect.any(Number) });
    expect(page.container.querySelector('[aria-label="Completed tasks"]')).not.toBeNull();
    await page.click("Completed (1)");
    expect(page.container.querySelector('[aria-label="Completed tasks"]')).toBeNull();
    await page.click("Completed (1)");
    await page.click(task.text);
    expect(readTasks(page.getProject())[0].completed).toBe(false);
    expect(readTasks(page.getProject())[0].completedAt).toBeUndefined();
    await page.click(`Delete task: ${task.text}`);
    expect(readTasks(page.getProject())).toEqual([]);
    expect(page.editor.state.doc.toString()).toBe("INT. ROOM - DAY\n\nWriting stays here.");
  });

  it("edits Notepad in the active screenplay's bundle settings without changing the screenplay", async () => {
    const page = await mountPage("notepad");
    const note = page.container.querySelector<HTMLTextAreaElement>("textarea")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    await act(async () => { setter.call(note, "Draft goals\nதமிழ்"); note.dispatchEvent(new Event("input", { bubbles: true })); });
    expect(readNotepad(page.getProject())).toBe("Draft goals\nதமிழ்");
    expect(page.editor.state.doc.toString()).toBe("INT. ROOM - DAY\n\nWriting stays here.");
    await page.click("Close Notepad");
    expect(page.onClose).toHaveBeenCalledOnce();
  });

  it("renders marker details, filters by color and jumps to the original source line", async () => {
    const source = "INT. ROOM - DAY #2A# [[storyline A]]\n\n[[marker red: Door cue]]\n\n[[marker blue: Window cue]]";
    const page = await mountPage("markers", source);
    expect(page.container.querySelectorAll(".marker-card")).toHaveLength(2);
    expect(page.container.textContent).toContain("#2A");
    expect(page.container.querySelector(".marker-card-context")?.textContent).toBe("INT. ROOM - DAY");
    await page.click("Filter marker colors");
    const blue = Array.from(page.container.querySelectorAll<HTMLButtonElement>(".activity-color-filters button")).find((button) => button.textContent === "blue1")!;
    await act(async () => blue.click());
    expect(page.container.querySelectorAll(".marker-card")).toHaveLength(1);
    expect(page.container.querySelector(".marker-card")?.textContent).toContain("Window cue");
    await act(async () => page.container.querySelector<HTMLButtonElement>(".marker-card")!.click());
    expect(page.onNavigate).toHaveBeenCalledWith(4);
    expect(page.editor.state.doc.toString()).toBe(source);
  });

  it("provides Insert/Delete and undo in Parking, with no Add to parking button", async () => {
    const item = { id: "old", text: "Parked passage", createdAt: 1 };
    const page = await mountPage("parking", "Existing draft", [item]);
    expect(Array.from(page.container.querySelectorAll("button")).some((button) => button.textContent?.includes("Add to parking"))).toBe(false);
    await page.click("Insert at cursor");
    expect(page.editor.state.doc.toString()).toBe("Parked passage\nExisting draft");
    expect(readParking(page.getProject())).toEqual([]);
    await page.click("Undo parking change");
    expect(page.editor.state.doc.toString()).toBe("Existing draft");
    expect(readParking(page.getProject())).toEqual([item]);
    await page.click("Delete");
    expect(readParking(page.getProject())).toEqual([]);
    await page.click("Undo parking change");
    expect(readParking(page.getProject())).toEqual([item]);
    expect(page.editor.state.doc.toString()).toBe("Existing draft");
  });

  it("dismisses marker color options before closing the page on Android Back", async () => {
    const page = await mountPage("markers");
    await page.click("Filter marker colors");
    await act(async () => window.dispatchEvent(new Event("actone:back-pressed", { cancelable: true })));
    expect(page.container.querySelector(".activity-color-filters")).toBeNull();
    expect(page.onClose).not.toHaveBeenCalled();
    await act(async () => window.dispatchEvent(new Event("actone:back-pressed", { cancelable: true })));
    expect(page.onClose).toHaveBeenCalledOnce();
  });
});
