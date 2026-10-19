import { projectBytes, type Project } from "./project";
import { writeToPath } from "../platform/files";
import { recordRecentProject } from "./storage";

export async function saveProjectToFile(project: Project): Promise<void> {
  if (!project.filePath) {
    throw new Error("Choose a .actone save location before saving this project.");
  }
  if (!await writeToPath(project.filePath, projectBytes(project))) {
    throw new Error("The file could not be saved. Your changes are still unsaved.");
  }
  recordRecentProject(project);
}
