import { useState, type FormEvent } from "react";
import { Box, Button, TextField, Typography } from "@mui/material";
import { Sheet } from "./Sheet";

interface NewProjectDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (projectName: string) => void;
}

export function NewProjectDialog({
  open,
  onClose,
  onSubmit,
}: NewProjectDialogProps) {
  const [name, setName] = useState("Untitled");

  if (!open) {
    return null;
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim() || "Untitled";
    onSubmit(trimmed);
  };

  return (
    <Sheet label="New project" onClose={onClose}>
      <Box
        component="form"
        sx={{ display: "flex", flexDirection: "column", gap: 2 }}
        onSubmit={handleSubmit}
      >
        <Typography sx={{ fontSize: 16, fontWeight: 700 }}>
          New Project
        </Typography>

        <TextField
          id="new-project-title"
          label="Project name"
          autoFocus
          value={name}
          slotProps={{ htmlInput: { maxLength: 100 } }}
          onChange={(event) => setName(event.target.value)}
          fullWidth
          size="small"
        />

        <Button
          variant="contained"
          type="submit"
          disabled={!name.trim()}
          sx={{ py: 1.25, borderRadius: "8px" }}
        >
          Choose Save Location
        </Button>
      </Box>
    </Sheet>
  );
}
