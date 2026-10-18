import { Box, Button, Typography } from "@mui/material";
import { Sheet } from "./Sheet";
import type { Project } from "../document/project";

interface ScriptSelectorSheetProps {
  open: boolean;
  project: Project | null;
  onClose: () => void;
  onSelectScript: (scriptIndex: number) => void;
}

export function ScriptSelectorSheet({
  open,
  project,
  onClose,
  onSelectScript,
}: ScriptSelectorSheetProps) {
  if (!open || !project) {
    return null;
  }

  return (
    <Sheet label="Project screenplays" onClose={onClose}>
      <Typography sx={{ fontSize: 16, fontWeight: 700, mb: 1.5 }}>
        Project Screenplays
      </Typography>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
        {project.bundle.scripts.map((script, index) => {
          if (script.type === "markdown") {
            return null;
          }

          const isActive = index === project.activeScript;

          return (
            <Button
              key={script.fileName}
              variant={isActive ? "contained" : "outlined"}
              onClick={() => {
                onSelectScript(index);
                onClose();
              }}
              sx={{
                justifyContent: "space-between",
                py: 1.2,
                px: 2,
                borderRadius: "8px",
              }}
            >
              <span>{script.name}</span>
              {isActive && <span>✓</span>}
            </Button>
          );
        })}
      </Box>
    </Sheet>
  );
}
