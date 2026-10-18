import { useState, type FormEvent } from "react";
import {
  Box,
  Button,
  FormControl,
  FormControlLabel,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from "@mui/material";
import { Sheet } from "./Sheet";

interface NewDocumentDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (documentName: string, documentType: "fountain" | "markdown") => void;
}

export function NewDocumentDialog({
  open,
  onClose,
  onSubmit,
}: NewDocumentDialogProps) {
  const [name, setName] = useState("");
  const [docType, setDocType] = useState<"fountain" | "markdown">("fountain");

  if (!open) {
    return null;
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSubmit(trimmed, docType);
    setName("");
    onClose();
  };

  return (
    <Sheet label="New document" onClose={onClose}>
      <Box
        component="form"
        sx={{ display: "flex", flexDirection: "column", gap: 2 }}
        onSubmit={handleSubmit}
      >
        <Typography sx={{ fontSize: 16, fontWeight: 700 }}>
          New Document
        </Typography>

        <TextField
          id="new-document-name"
          label="Document name"
          placeholder="e.g. Chapter 1 or Episode 2"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          fullWidth
          size="small"
        />

        <FormControl component="fieldset">
          <Typography
            sx={{
              fontSize: 11,
              fontWeight: 700,
              color: "text.secondary",
              mb: 1,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
            }}
          >
            Document Type
          </Typography>
          <RadioGroup
            value={docType}
            onChange={(e) => setDocType(e.target.value as "fountain" | "markdown")}
          >
            <Box
              sx={{
                p: 1.25,
                mb: 1,
                borderRadius: "8px",
                border: "1px solid",
                borderColor: docType === "fountain" ? "text.primary" : "divider",
                bgcolor: docType === "fountain" ? "action.hover" : "transparent",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
              onClick={() => setDocType("fountain")}
            >
              <FormControlLabel
                value="fountain"
                control={<Radio size="small" />}
                label={
                  <Box>
                    <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>
                      Screenplay (.fountain)
                    </Typography>
                    <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
                      Industry-standard screenplay formatting
                    </Typography>
                  </Box>
                }
                sx={{ m: 0, width: "100%" }}
              />
            </Box>

            <Box
              sx={{
                p: 1.25,
                borderRadius: "8px",
                border: "1px solid",
                borderColor: "divider",
                bgcolor: "transparent",
                opacity: 0.45,
                cursor: "not-allowed",
              }}
            >
              <FormControlLabel
                value="markdown"
                disabled
                control={<Radio size="small" disabled />}
                label={
                  <Box>
                    <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: "text.disabled" }}>
                      Prose (.md) — Coming soon
                    </Typography>
                    <Typography sx={{ fontSize: 11.5, color: "text.disabled" }}>
                      Novels, treatments, and rich markdown prose
                    </Typography>
                  </Box>
                }
                sx={{ m: 0, width: "100%" }}
              />
            </Box>
          </RadioGroup>
        </FormControl>

        <Box sx={{ display: "flex", gap: 1, mt: 0.5 }}>
          <Button
            variant="outlined"
            onClick={onClose}
            sx={{ flex: 1, py: 1, borderRadius: "8px", textTransform: "none" }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            type="submit"
            disabled={!name.trim()}
            sx={{
              flex: 1,
              py: 1,
              borderRadius: "8px",
              bgcolor: "#18181b",
              color: "#ffffff",
              textTransform: "none",
              fontWeight: 600,
              "&:hover": { bgcolor: "#27272a" },
            }}
          >
            Create
          </Button>
        </Box>
      </Box>
    </Sheet>
  );
}
