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
