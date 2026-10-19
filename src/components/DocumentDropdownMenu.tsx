import { useState } from "react";
import { Box, Button, Divider, Popover, Typography } from "@mui/material";
import { Icon } from "./Icons";
import { NewDocumentDialog } from "./NewDocumentDialog";
import type { Project } from "../document/project";

interface DocumentDropdownMenuProps {
  open: boolean;
  anchorEl: HTMLElement | null;
  project: Project | null;
  onClose: () => void;
  onSelectScript: (scriptIndex: number) => void;
  onAddScript: (name: string, type: "fountain" | "markdown") => void;
}

export function DocumentDropdownMenu({
  open,
  anchorEl,
  project,
  onClose,
  onSelectScript,
  onAddScript,
}: DocumentDropdownMenuProps) {
  const [isNewDialogOpen, setIsNewDialogOpen] = useState(false);

  if (!project) {
    return null;
  }

  return (
    <>
      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={onClose}
        anchorOrigin={{
          vertical: "top",
          horizontal: "center",
        }}
        transformOrigin={{
          vertical: "bottom",
          horizontal: "center",
        }}
        slotProps={{
          paper: {
            elevation: 0,
            sx: {
              mb: 1.2,
              borderRadius: "14px",
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "background.paper",
              width: "min(340px, 92vw)",
              maxHeight: "65vh",
              p: 1.75,
              overflowY: "auto",
              boxShadow: "0 -8px 36px rgba(0, 0, 0, 0.16), 0 -2px 8px rgba(0, 0, 0, 0.06)",
              transformOrigin: "bottom center",
              animation: "dropdownBouncyEntranceUp 0.24s cubic-bezier(0.34, 1.56, 0.64, 1)",
              "@keyframes dropdownBouncyEntranceUp": {
                "0%": {
                  opacity: 0,
                  transform: "scale(0.92) translateY(8px)",
                },
                "65%": {
                  opacity: 1,
                  transform: "scale(1.02) translateY(-2px)",
                },
                "100%": {
                  opacity: 1,
                  transform: "scale(1) translateY(0)",
                },
              },
            },
          },
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1.25, px: 0.5 }}>
          <Typography
            sx={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.07em",
              color: "text.secondary",
              textTransform: "uppercase",
            }}
          >
            Project
          </Typography>
          <Typography
            sx={{
              fontSize: 11,
              fontWeight: 600,
              color: "text.disabled",
            }}
          >
            {project.bundle.scripts.length} {project.bundle.scripts.length === 1 ? "file" : "files"}
          </Typography>
        </Box>

        {/* Files in bundle order */}
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75, mb: 1.5 }}>
          {project.bundle.scripts.map((script, index) => {
            const isMarkdown =
              script.type === "markdown" ||
              /\.(md|markdown)$/i.test(script.fileName || "");
            const isActive = index === project.activeScript;
            const displayName =
              script.fileName?.split("/").pop() ||
              (script.name.includes(".")
                ? script.name
                : `${script.name}.${isMarkdown ? "md" : "fountain"}`);

            return (
              <Button
                key={script.fileName || `${script.name}-${index}`}
                variant={isActive ? "contained" : "outlined"}
                disabled={isMarkdown}
                onClick={() => {
                  if (!isMarkdown) {
                    onSelectScript(index);
                    onClose();
                  }
                }}
                sx={{
                  justifyContent: "space-between",
                  py: 1,
                  px: 1.5,
                  borderRadius: "8px",
                  fontSize: 12.5,
                  fontWeight: isActive ? 600 : 500,
                  bgcolor: isActive ? "#18181b" : "transparent",
                  color: isActive ? "#ffffff" : "text.primary",
                  borderColor: "divider",
                  textTransform: "none",
                  opacity: isMarkdown ? 0.45 : 1,
                  cursor: isMarkdown ? "default" : "pointer",
                  transition: "transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.15s ease",
                  "&:active": !isMarkdown ? { transform: "scale(0.97)" } : undefined,
                  "&:hover": {
                    bgcolor: isActive ? "#27272a" : isMarkdown ? "transparent" : "action.hover",
                  },
                }}
              >
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    marginRight: 8,
                  }}
                >
                  {displayName}
                </span>

                <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexShrink: 0 }}>
                  <Typography
                    variant="caption"
                    component="span"
                    sx={{
                      bgcolor: isMarkdown
                        ? "rgba(46, 170, 220, 0.15)"
                        : isActive
                        ? "rgba(255, 255, 255, 0.18)"
                        : "action.hover",
                      border: "1px solid",
                      borderColor: isMarkdown
                        ? "rgba(46, 170, 220, 0.35)"
                        : isActive
                        ? "rgba(255, 255, 255, 0.3)"
                        : "divider",
                      color: isMarkdown
                        ? "#2eaadc"
                        : isActive
                        ? "#ffffff"
                        : "text.secondary",
                      px: 0.65,
                      py: 0.15,
                      borderRadius: "4px",
                      fontSize: "0.68rem",
                      fontWeight: 700,
                      letterSpacing: "0.04em",
                      lineHeight: 1,
                      textTransform: "uppercase",
                    }}
                  >
                    {isMarkdown ? "PROSE" : "SCRIPT"}
                  </Typography>

                  {isActive && (
                    <span style={{ fontWeight: 700, fontSize: 13, color: "#ffffff" }}>✓</span>
                  )}
                </Box>
              </Button>
            );
          })}
        </Box>

        <Divider sx={{ my: 1 }} />

        {/* Single New Document Button */}
        <Button
          variant="contained"
          fullWidth
          onClick={() => setIsNewDialogOpen(true)}
          startIcon={<Icon name="plus" size={15} />}
          sx={{
            py: 0.9,
            borderRadius: "8px",
            bgcolor: "#18181b",
            color: "#ffffff",
            textTransform: "none",
            fontSize: 12.5,
            fontWeight: 600,
            transition: "transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.15s ease",
            "&:active": { transform: "scale(0.97)" },
            "&:hover": { bgcolor: "#27272a" },
          }}
        >
          New Document
        </Button>
      </Popover>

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
