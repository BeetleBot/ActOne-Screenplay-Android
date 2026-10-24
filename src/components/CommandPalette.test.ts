import { describe, expect, it, vi } from "vitest";
import { commandCategoryHeading, filteredCommands, type WriterCommand } from "./CommandPalette";

describe("CommandPalette filtering", () => {
  it("groups all commands in desktop category order while preserving order within each category", () => {
    const commands: WriterCommand[] = [
      { id: "view", category: "View", label: "Hide markup", keywords: "", run: vi.fn() },
      { id: "new", category: "File", label: "New project", keywords: "", run: vi.fn() },
      { id: "undo", category: "Edit", label: "Undo", keywords: "", run: vi.fn() },
      { id: "fixFormatting", category: "Format", label: "Fix Formatting", keywords: "clean spaces", run: vi.fn() },
      { id: "save", category: "File", label: "Save", keywords: "", run: vi.fn() },
      { id: "switch", category: "Navigation", label: "Switch screenplay", keywords: "", run: vi.fn() },
    ];
    const grouped = filteredCommands(commands, "", true);
    expect(grouped.map((command) => command.id)).toEqual(["new", "save", "undo", "switch", "view", "fixFormatting"]);
    expect(grouped.map((_, index) => commandCategoryHeading(grouped, index, true))).toEqual(["File", null, "Edit", "Navigation", "View", "Format"]);
    expect(filteredCommands(commands, "file", true).map((command) => command.id)).toEqual(["new", "save"]);
    expect(filteredCommands(commands, "fix formatting", false).map((command) => command.id)).toEqual(["fixFormatting"]);
    expect(filteredCommands(commands, "clean spaces", false).map((command) => command.id)).toEqual(["fixFormatting"]);
    expect(commandCategoryHeading(grouped, 0, false)).toBeNull();
    expect(commands[0].id).toBe("view");
  });
  const sampleCommands: WriterCommand[] = [
    { id: "home", label: "Go to Welcome screen", keywords: "home recent documents", run: vi.fn() },
    { id: "new", label: "New project", keywords: "create draft project", run: vi.fn() },
    { id: "save", label: "Save", keywords: "save write disk", run: vi.fn() },
    { id: "saveCopy", label: "Save .actone copy", keywords: "download file save as copy", run: vi.fn() },
    { id: "pdf", label: "Export PDF", keywords: "print document", run: vi.fn() },
  ];

  it("returns no commands when query is empty and showAll is false", () => {
    expect(filteredCommands(sampleCommands, "", false)).toEqual([]);
    expect(filteredCommands(sampleCommands, "   ", false)).toEqual([]);
  });

  it("returns all commands when showAll is true even with empty query", () => {
    expect(filteredCommands(sampleCommands, "", true)).toHaveLength(sampleCommands.length);
  });

  it("filters commands by matching terms in label or keywords", () => {
    const saveMatches = filteredCommands(sampleCommands, "save", false);
    expect(saveMatches.map(c => c.id)).toEqual(["save", "saveCopy"]);

    const newMatches = filteredCommands(sampleCommands, "project", false);
    expect(newMatches.map(c => c.id)).toEqual(["new"]);

    const multiTermMatches = filteredCommands(sampleCommands, "save copy", false);
    expect(multiTermMatches.map(c => c.id)).toEqual(["saveCopy"]);
  });

  it("returns empty array when no commands match query", () => {
    expect(filteredCommands(sampleCommands, "nonexistent xyz", false)).toEqual([]);
  });
});
