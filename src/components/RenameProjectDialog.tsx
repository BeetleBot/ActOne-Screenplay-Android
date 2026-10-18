import { useState, useEffect, type FormEvent } from "react";
import { Box, Button, TextField, Typography } from "@mui/material";
import { Sheet } from "./Sheet";

interface RenameProjectDialogProps {
  open: boolean;
  initialName: string;
  onClose: () => void;
  onRename: (newName: string) => void;
}

export function RenameProjectDialog({
  open,
  initialName,
  onClose,
  onRename,
}: RenameProjectDialogProps) {
  const [name, setName] = useState(initialName);

  useEffect(() => {
    setName(initialName);
  }, [initialName]);

  if (!open) {
    return null;
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed) {
      onRename(trimmed);
    }
    onClose();
  };

  return (
    <Sheet label="Rename screenplay" onClose={onClose}>
      <Box
        component="form"
        sx={{ display: "flex", flexDirection: "column", gap: 2 }}
        onSubmit={handleSubmit}
      >
        <Typography sx={{ fontSize: 16, fontWeight: 700 }}>
          Rename Screenplay
        </Typography>

        <TextField
          id="draft-name"
          label="Screenplay name"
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
          Done
        </Button>
      </Box>
    </Sheet>
  );
}
