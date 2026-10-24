import { Box, Button, Typography } from "@mui/material";
import { Sheet } from "./Sheet";
import { Icon } from "./Icons";
import type { FixFormattingReport } from "../utils/fixFormatting";

interface FixFormattingSheetProps {
  open: boolean;
  onClose: () => void;
  report: FixFormattingReport | null;
}

export function FixFormattingSheet({
  open,
  onClose,
  report,
}: FixFormattingSheetProps) {
  if (!open || !report) return null;

  const stats = [
    { label: "Lines Removed", count: report.linesRemoved },
    { label: "Dialogue Blank Lines Collapsed", count: report.dialogueSpacesCleaned },
    { label: "Syntax Prefixes Trimmed", count: report.syntaxPrefixesTrimmed },
    { label: "Inline Note Spaces Trimmed", count: report.notesTrimmed },
  ];

  return (
    <Sheet label="Fix Formatting Result" onClose={onClose}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 0.5 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.75,
            p: 1.75,
            bgcolor: "var(--hover-bg, rgba(255, 255, 255, 0.04))",
            borderRadius: "12px",
            border: "1px solid var(--border-subtle, rgba(255, 255, 255, 0.08))",
          }}
        >
          <Box
            sx={{
              width: 40,
              height: 40,
              bgcolor: "var(--accent-color)",
              color: "var(--on-accent, #ffffff)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              borderRadius: "10px",
            }}
          >
            <Icon name="check" size={22} />
          </Box>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography sx={{ fontWeight: 700, fontSize: 15, lineHeight: 1.3, color: "var(--text-main)" }}>
              {report.totalChanges > 0 ? "Format Cleaned & Fixed" : "Already Clean"}
            </Typography>
            <Typography sx={{ color: "var(--text-muted)", display: "block", mt: 0.25, fontSize: 12 }}>
              {report.totalChanges > 0
                ? `${report.totalChanges} total layout adjustment${report.totalChanges === 1 ? "" : "s"} applied.`
                : "Your screenplay matches all industry formatting rules."}
            </Typography>
          </Box>
        </Box>

        <Box
          sx={{
            bgcolor: "var(--bg-app, rgba(0, 0, 0, 0.2))",
            borderRadius: "12px",
            display: "flex",
            flexDirection: "column",
            border: "1px solid var(--border-subtle, rgba(255, 255, 255, 0.08))",
            overflow: "hidden",
          }}
        >
          {stats.map((stat, idx) => (
            <Box
              key={stat.label}
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                py: 1.25,
                px: 1.75,
                borderBottom: idx < stats.length - 1 ? "1px solid var(--border-subtle, rgba(255, 255, 255, 0.08))" : "none",
              }}
            >
              <Typography sx={{ fontSize: 13, fontWeight: 500, color: "var(--text-main)" }}>
                {stat.label}
              </Typography>
              <Typography
                sx={{
                  fontFamily: "var(--font-mono, monospace)",
                  fontWeight: 700,
                  fontSize: 13,
                  color: stat.count > 0 ? "var(--accent-color)" : "var(--text-muted)",
                }}
              >
                {stat.count}
              </Typography>
            </Box>
          ))}
        </Box>

        <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 0.5 }}>
          <Button
            variant="contained"
            onClick={onClose}
            sx={{
              borderRadius: "10px",
              textTransform: "none",
              fontWeight: 600,
              fontSize: 14,
              minHeight: 40,
              px: 3,
              bgcolor: "var(--accent-color)",
              color: "var(--on-accent, #ffffff)",
              "&:hover": {
                bgcolor: "var(--accent-color)",
              },
            }}
          >
            Done
          </Button>
        </Box>
      </Box>
    </Sheet>
  );
}
