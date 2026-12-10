import { useState } from "react";
import { Box, Button, Divider, Typography } from "@mui/material";
import { Sheet } from "./Sheet";
import { Icon } from "./Icons";
import { NewDocumentDialog } from "./ProjectDialogs";
import type { DocumentType } from "../document/desktopBundle";
import type { Project } from "../document/project";

interface ScriptSelectorSheetProps {
  open: boolean;
  project: Project | null;
  onClose: () => void;
  onSelectScript: (scriptIndex: number) => void;
  onAddScript: (name: string, type: DocumentType) => void;
}

export function ScriptSelectorSheet({
  open,
  project,
  onClose,
  onSelectScript,
  onAddScript,
}: ScriptSelectorSheetProps) {
  const [isNewDialogOpen, setIsNewDialogOpen] = useState(false);

  if (!open || !project) {
    return null;
  }

  const scripts = project.bundle.scripts.map((script, index) => ({
    script,
    index,
    fileName:
      script.fileName?.split("/").pop() ||
      (script.name.includes(".")
        ? script.name
        : `${script.name}.${script.type === "markdown" ? "md" : "fountain"}`),
  }));

  const screenplays = scripts.filter((s) => s.script.type !== "markdown");
  const proseFiles = scripts.filter((s) => s.script.type === "markdown");

  return (
    <>
      <Sheet label="Project documents" onClose={onClose}>
        <Typography sx={{ fontSize: 16, fontWeight: 700, mb: 1.5 }}>
          Project Documents
        </Typography>

        {/* Screenplays Section */}
        <Box sx={{ mb: 2 }}>
          <Typography
            sx={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "text.secondary",
              mb: 0.75,
              textTransform: "uppercase",
            }}
          >
            Screenplays
          </Typography>

          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
            {screenplays.map(({ script, index, fileName }) => {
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
                    py: 1.1,
                    px: 2,
                    borderRadius: "8px",
                    fontSize: 13,
                    fontWeight: isActive ? 600 : 500,
                    bgcolor: isActive ? "var(--accent-color)" : "transparent",
                    color: isActive ? "var(--on-accent)" : "text.primary",
                    borderColor: "divider",
                    textTransform: "none",
                    "&:hover": {
                      bgcolor: isActive ? "var(--accent-color)" : "action.hover",
                    },
                  }}
                >
                  <span>{fileName}</span>
                </Button>
              );
            })}
          </Box>
        </Box>

        <Divider sx={{ my: 1.5 }} />

        {/* Prose Section (Coming soon) */}
        <Box sx={{ mb: 2 }}>
          <Typography
            sx={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "text.secondary",
              mb: 0.75,
              textTransform: "uppercase",
            }}
          >
            Prose
          </Typography>

          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
            {proseFiles.length > 0 ? (
              proseFiles.map(({ script, fileName }) => (
                <Button
                  key={script.fileName}
                  disabled
                  variant="outlined"
                  sx={{
                    justifyContent: "space-between",
                    py: 1.1,
                    px: 2,
                    borderRadius: "8px",
                    fontSize: 13,
                    opacity: 0.45,
                    borderColor: "divider",
                    textTransform: "none",
                  }}
                >
                  <span>{fileName}</span>
                  <span style={{ fontSize: 11 }}>Coming soon</span>
                </Button>
              ))
            ) : (
              <Typography sx={{ fontSize: 12, color: "text.secondary", fontStyle: "italic", px: 0.5 }}>
                Prose support is coming soon.
              </Typography>
            )}
          </Box>
        </Box>

        {/* Single New Document Button */}
        <Button
          variant="contained"
          fullWidth
          onClick={() => setIsNewDialogOpen(true)}
          startIcon={<Icon name="plus" size={16} />}
          sx={{
            py: 1.1,
            borderRadius: "8px",
            bgcolor: "var(--accent-color)",
            color: "var(--on-accent)",
            textTransform: "none",
            fontSize: 13,
            fontWeight: 600,
            mt: 1,
            "&:hover": { bgcolor: "var(--accent-color)" },
          }}
        >
          + New Document
        </Button>
      </Sheet>

      <NewDocumentDialog
        open={isNewDialogOpen}
        onClose={() => setIsNewDialogOpen(false)}
        onSubmit={(docName, docType) => {
          onAddScript(docName, docType);
          setIsNewDialogOpen(false);
          onClose();
        }}
      />
    </>
  );
}

