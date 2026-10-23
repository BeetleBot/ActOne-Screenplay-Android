import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { DocumentDropdownMenu } from "./DocumentDropdownMenu";
import { newProject } from "../document/project";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("DocumentDropdownMenu", () => {
  it("renders screenplays and disabled prose items dropping down", async () => {
    const project = newProject("MyMovie");
    project.bundle.scripts = [
      { name: "Screenplay", fileName: "files/Screenplay.fountain", type: "fountain", content: "", savedContent: "" },
      { name: "Deleted Scenes", fileName: "files/Deleted Scenes.fountain", type: "fountain", content: "", savedContent: "" },
      { name: "Notes", fileName: "files/Notes.md", type: "markdown", content: "", savedContent: "" },
    ];
    project.activeScript = 0;

    const anchor = document.createElement("button");
    document.body.appendChild(anchor);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <DocumentDropdownMenu
          open={true}
          anchorEl={anchor}
          project={project}
          onClose={() => {}}
          onSelectScript={() => {}}
          onAddScript={() => {}}
        />
      );
    });

    expect(document.body.textContent).toContain("Project");
    expect(document.body.textContent).toContain("Screenplay.fountain");
    expect(document.body.textContent).toContain("SCRIPT");
    expect(document.body.textContent).toContain("Deleted Scenes.fountain");
    expect(document.body.textContent).toContain("Notes.md");
    expect(document.body.textContent).toContain("PROSE");
    expect(document.body.textContent).toContain("New Document");

    await act(async () => {
      root.unmount();
    });
    container.remove();
    anchor.remove();
  });

  it("selects screenplay when clicked", async () => {
    const project = newProject("MyMovie");
    project.bundle.scripts = [
      { name: "Scene 1", fileName: "files/Scene 1.fountain", type: "fountain", content: "", savedContent: "" },
      { name: "Scene 2", fileName: "files/Scene 2.fountain", type: "fountain", content: "", savedContent: "" },
    ];
    project.activeScript = 0;

    const onSelectScript = vi.fn();
    const anchor = document.createElement("button");
    document.body.appendChild(anchor);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <DocumentDropdownMenu
          open={true}
          anchorEl={anchor}
          project={project}
          onClose={() => {}}
          onSelectScript={onSelectScript}
          onAddScript={() => {}}
        />
      );
    });

    const buttons = Array.from(document.body.querySelectorAll("button"));
    const scene2Btn = buttons.find((b) => b.textContent?.includes("Scene 2.fountain"));
    expect(scene2Btn).toBeDefined();

    await act(async () => {
      scene2Btn?.click();
    });

    expect(onSelectScript).toHaveBeenCalledWith(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
    anchor.remove();
  });
});

it("offers a compact three-dot menu and confirms deletion", async () => {
  const project = newProject("Film");
  const onSelect = vi.fn(); const onManage = vi.fn().mockResolvedValue(undefined);
  const container = document.createElement("div"); document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => root.render(<DocumentDropdownMenu open anchorEl={null} project={project} onClose={vi.fn()} onSelectScript={onSelect} onAddScript={vi.fn()} onManageDocument={onManage} />));
  const options = container.querySelector<HTMLButtonElement>('[aria-label="Options for Screenplay.fountain"]')!;
  await act(async () => options.click());
  expect(onSelect).not.toHaveBeenCalled();
  const items = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'));
  expect(items.map((item) => item.textContent)).toEqual(["Rename", "Duplicate", "Delete"]);
  await act(async () => items[2].click());
  expect(onManage).not.toHaveBeenCalled();
  const confirm = Array.from(container.querySelectorAll<HTMLButtonElement>(".document-options button")).find((button) => button.textContent === "Delete document")!;
  await act(async () => confirm.click());
  expect(onManage).toHaveBeenCalledWith({ type: "delete", index: 0 });
  await act(async () => root.unmount()); container.remove();
});

it("reorders from the drag handle and cancels an interrupted drag", async () => {
  const project = newProject("Film");
  project.bundle.scripts.push({ ...project.bundle.scripts[0], name: "Second", fileName: "files/Second.fountain" });
  const onManage = vi.fn().mockResolvedValue(undefined);
  const container = document.createElement("div"); document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => root.render(<DocumentDropdownMenu open anchorEl={null} project={project} onClose={vi.fn()} onSelectScript={vi.fn()} onAddScript={vi.fn()} onManageDocument={onManage} />));
  const rows = container.querySelectorAll<HTMLElement>("[data-document-index]");
  rows.forEach((row, index) => { row.getBoundingClientRect = () => ({ top: index * 50, bottom: (index + 1) * 50, left: 0, right: 300, width: 300, height: 50, x: 0, y: index * 50, toJSON: () => ({}) }); });
  const handle = container.querySelector<HTMLButtonElement>(".document-drag-handle")!;
  handle.setPointerCapture = vi.fn(); handle.hasPointerCapture = () => false;
  const pointer = (type: string, y: number) => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, { button: 0, pointerId: 1, clientX: 10, clientY: y }); handle.dispatchEvent(event);
  };
  await act(async () => { pointer("pointerdown", 20); pointer("pointermove", 80); pointer("pointercancel", 80); });
  expect(onManage).not.toHaveBeenCalled();
  await act(async () => { pointer("pointerdown", 20); pointer("pointermove", 80); pointer("pointerup", 80); });
  expect(onManage).toHaveBeenCalledWith({ type: "move", index: 0, to: 1 });
  await act(async () => root.unmount()); container.remove();
});
