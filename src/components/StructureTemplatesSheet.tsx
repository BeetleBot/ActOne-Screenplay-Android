import { useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import { Sheet } from "./Sheet";
import { Icon } from "./Icons";
import {
  STRUCTURE_TEMPLATES,
  buildStructureFountain,
  type StructureTemplate,
} from "../screenplay/structures";

export interface StructureTemplatesSheetProps {
  open: boolean;
  onClose: () => void;
  onInsertAtCursor: (text: string) => void;
  onAppendToEnd: (text: string) => void;
  onOverwrite: (text: string) => void;
  onCreateNewScript: (name: string, text: string) => void;
  hasOpenProject: boolean;
}

export function StructureTemplatesSheet({
  open,
  onClose,
  onInsertAtCursor,
  onAppendToEnd,
  onOverwrite,
  onCreateNewScript,
  hasOpenProject,
}: StructureTemplatesSheetProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<StructureTemplate>(
    STRUCTURE_TEMPLATES[0]
  );
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

  if (!open) return null;

  const handleInsertAtCursor = () => {
    onInsertAtCursor(buildStructureFountain(selectedTemplate, false));
    onClose();
  };

  const handleAppend = () => {
    onAppendToEnd(buildStructureFountain(selectedTemplate, true));
    onClose();
  };

  const handleOverwrite = () => {
    if (!confirmOverwrite) {
      setConfirmOverwrite(true);
      return;
    }
    onOverwrite(buildStructureFountain(selectedTemplate, true));
    onClose();
  };

  const handleCreateNewScript = () => {
    const scriptName = selectedTemplate.name.replace(/[^a-zA-Z0-9_-]/g, "_");
    onCreateNewScript(scriptName, buildStructureFountain(selectedTemplate, true));
    onClose();
  };

  return (
    <Sheet label="Structure & Beat Sheet Templates" onClose={onClose}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, pt: 0.5 }}>
        {/* Header */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <Box
            sx={{
              width: 36,
              height: 36,
              bgcolor: "var(--accent-color)",
              color: "var(--on-accent, #ffffff)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "10px",
              flexShrink: 0,
            }}
          >
            <Icon name="activity" size={20} />
          </Box>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography sx={{ fontWeight: 700, fontSize: 16, lineHeight: 1.25, color: "var(--text-main)" }}>
              Story Structures & Beat Sheets
            </Typography>
            <Typography sx={{ color: "var(--text-muted)", fontSize: 12, mt: 0.25 }}>
              Choose a classic framework to outline your narrative
            </Typography>
          </Box>
        </Box>

        {/* Templates List */}
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 1,
            maxHeight: "36vh",
            overflowY: "auto",
            pr: 0.5,
          }}
        >
          {STRUCTURE_TEMPLATES.map((tmpl) => {
            const isSelected = selectedTemplate.name === tmpl.name;
            return (
              <Box
                key={tmpl.name}
                onClick={() => {
                  setSelectedTemplate(tmpl);
                  setConfirmOverwrite(false);
                }}
                sx={{
                  p: 1.5,
                  borderRadius: "10px",
                  border: "1px solid",
                  borderColor: isSelected
                    ? "var(--accent-color)"
                    : "var(--border-subtle, rgba(255, 255, 255, 0.08))",
                  bgcolor: isSelected
                    ? "color-mix(in srgb, var(--accent-color) 12%, transparent)"
                    : "var(--bg-app, rgba(0, 0, 0, 0.2))",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  "&:active": {
                    transform: "scale(0.99)",
                  },
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <Typography
                    sx={{
                      fontSize: 13.5,
                      fontWeight: 700,
                      color: isSelected ? "var(--accent-color)" : "var(--text-main)",
                    }}
                  >
                    {tmpl.name}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: "var(--text-muted)",
                      bgcolor: "var(--hover-bg, rgba(255, 255, 255, 0.06))",
                      px: 1,
                      py: 0.2,
                      borderRadius: "12px",
                    }}
                  >
                    {tmpl.beats.length} beats
                  </Typography>
                </Box>
                <Typography
                  sx={{
                    color: "var(--text-muted)",
                    fontSize: 11.5,
                    lineHeight: 1.35,
                    mt: 0.5,
                  }}
                >
                  {tmpl.description}
                </Typography>
              </Box>
            );
          })}
        </Box>

        {/* Selected Template Beat Preview Pill */}
        <Box
          sx={{
            p: 1.25,
            borderRadius: "10px",
            bgcolor: "var(--hover-bg, rgba(255, 255, 255, 0.04))",
            border: "1px solid var(--border-subtle, rgba(255, 255, 255, 0.08))",
          }}
        >
          <Typography
            sx={{
              fontSize: 11,
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              color: "var(--text-muted)",
              mb: 0.5,
            }}
          >
            Included Beats ({selectedTemplate.beats.length})
          </Typography>
          <Typography
            sx={{
              fontSize: 11.5,
              color: "var(--text-main)",
              lineHeight: 1.4,
              overflow: "hidden",
              textOverflow: "ellipsis",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
            }}
          >
            {selectedTemplate.beats.map((b) => b.label).join(" • ")}
          </Typography>
        </Box>

        {/* Action Buttons */}
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1, mt: 0.5 }}>
          {hasOpenProject && (
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
              <Button
                variant="contained"
                onClick={handleInsertAtCursor}
                sx={{
                  borderRadius: "10px",
                  textTransform: "none",
                  fontWeight: 600,
                  fontSize: 12.5,
                  py: 1,
                  bgcolor: "var(--accent-color)",
                  color: "var(--on-accent, #ffffff)",
                  "&:hover": { bgcolor: "var(--accent-color)" },
                }}
              >
                Insert at Cursor
              </Button>
              <Button
                variant="outlined"
                onClick={handleAppend}
                sx={{
                  borderRadius: "10px",
                  textTransform: "none",
                  fontWeight: 600,
                  fontSize: 12.5,
                  py: 1,
                  borderColor: "var(--border-subtle, rgba(255, 255, 255, 0.2))",
                  color: "var(--text-main)",
                }}
              >
                Append to End
              </Button>
            </Box>
          )}

          <Button
            variant={hasOpenProject ? "outlined" : "contained"}
            onClick={handleCreateNewScript}
            sx={{
              borderRadius: "10px",
              textTransform: "none",
              fontWeight: 600,
              fontSize: 12.5,
              py: 1,
              ...(hasOpenProject
                ? {
                    borderColor: "var(--border-subtle, rgba(255, 255, 255, 0.2))",
                    color: "var(--text-main)",
                  }
                : {
                    bgcolor: "var(--accent-color)",
                    color: "var(--on-accent, #ffffff)",
                  }),
            }}
          >
            {hasOpenProject ? "Add as New Document" : "Start Project with Template"}
          </Button>

          {hasOpenProject && (
            <Button
              variant="text"
              color={confirmOverwrite ? "error" : "inherit"}
              onClick={handleOverwrite}
              sx={{
                borderRadius: "10px",
                textTransform: "none",
                fontWeight: 600,
                fontSize: 12,
                py: 0.5,
                color: confirmOverwrite ? "var(--error-color, #ff5252)" : "var(--text-muted)",
              }}
            >
              {confirmOverwrite
                ? "Tap again to confirm overwriting current document"
                : "Overwrite current document..."}
            </Button>
          )}
        </Box>
      </Box>
    </Sheet>
  );
}
