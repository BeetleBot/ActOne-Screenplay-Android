import { Fragment, useState } from "react";
import {
  Box,
  Dialog,
  DialogContent,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemText,
  TextField,
  Typography,
} from "@mui/material";
import { Icon } from "./Icons";
import { ThemeLogo } from "./ThemeLogo";
import "./commandPaletteDock.css";

const commandCategories = ["File", "Edit", "Navigation", "View", "Format", "Settings", "Other"] as const;
export type CommandCategory = typeof commandCategories[number];

export interface WriterCommand {
  id: string;
  label: string;
  keywords: string;
  category?: CommandCategory;
  run: () => void;
}

export function filteredCommands(commands: WriterCommand[], query: string, showAll: boolean) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = !terms.length && !showAll
    ? []
    : commands.filter((command) =>
        terms.every((term) => `${command.label} ${command.keywords} ${command.category ?? ""}`.toLowerCase().includes(term))
      );
  return showAll ? matches.sort((a, b) => commandCategories.indexOf(a.category ?? "Other") - commandCategories.indexOf(b.category ?? "Other")) : matches;
}

export function commandCategoryHeading(commands: WriterCommand[], index: number, showAll: boolean): string | null {
  const category = commands[index]?.category ?? "Other";
  return showAll && (index === 0 || category !== (commands[index - 1]?.category ?? "Other")) ? category : null;
}

interface CommandPaletteProps {
  commands: WriterCommand[];
  onClose: () => void;
}

export function CommandPalette({ commands, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const options = filteredCommands(commands, query, showAll);

  const execute = (command: WriterCommand) => {
    onClose();
    command.run();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, options.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + options.length) % Math.max(1, options.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (options[selectedIndex]) {
        execute(options[selectedIndex]);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  const isExpanded = Boolean(query.trim() || showAll);

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      slotProps={{
        paper: {
          elevation: 0,
          sx: {
            borderRadius: isExpanded ? "16px" : "24px",
            border: 0,
            borderColor: "divider",
            boxShadow: "0 20px 48px -8px rgba(0, 0, 0, 0.16), 0 0 0 1px rgba(0, 0, 0, 0.04)",
            bgcolor: "background.paper",
            overflow: "hidden",
            m: 2,
            maxHeight: "65vh",
            transition: "all 0.22s cubic-bezier(0.16, 1, 0.3, 1)",
          },
        },
      }}
    >
      <Box
        sx={{
          p: 1.25,
          borderBottom: 0,
          borderColor: "divider",
          transition: "border-color 0.2s ease",
        }}
      >
        <TextField
          autoFocus
          fullWidth
          size="small"
          placeholder="Type a command or search…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelectedIndex(0);
          }}
          onKeyDown={handleKeyDown}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start" sx={{ color: "text.primary", mr: 1 }}>
                  <ThemeLogo size={20} />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    aria-label="Show all commands"
                    aria-pressed={showAll}
                    onClick={() => { setShowAll((v) => !v); setSelectedIndex(0); }}
                    sx={{
                      bgcolor: showAll ? "action.selected" : "transparent",
                      borderRadius: "6px",
                      p: 0.5,
                      color: "text.secondary",
                    }}
                  >
                    <Icon name="all" size={18} />
                  </IconButton>
                </InputAdornment>
              ),
              sx: {
                borderRadius: isExpanded ? "10px" : "18px",
                bgcolor: "background.default",
                fontSize: "14.5px",
                "& fieldset": { border: "none" },
                px: 1.25,
                py: 0.25,
                transition: "border-radius 0.2s ease",
              },
            },
          }}
        />
      </Box>

      {isExpanded && (
        <DialogContent sx={{ p: 1, maxHeight: "50vh", overflowY: "auto" }}>
          {options.length > 0 ? (
            <List disablePadding>
              {options.map((command, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <Fragment key={command.id}>
                  {commandCategoryHeading(options, idx, showAll) && <li className="command-category-heading" role="presentation">{commandCategoryHeading(options, idx, showAll)}</li>}
                  <ListItemButton
                    key={command.id}
                    selected={isSelected}
                    onClick={() => execute(command)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    sx={{
                      borderRadius: "8px",
                      py: 1.2,
                      px: 1.5,
                      my: 0.25,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      transition: "all 0.15s ease",
                      "&.Mui-selected": {
                        bgcolor: "action.selected",
                      },
                      "&:hover": {
                        bgcolor: "action.hover",
                      },
                    }}
                  >
                    <ListItemText
                      primary={
                        <Typography sx={{ fontSize: "13.5px", fontWeight: isSelected ? 600 : 500, color: "text.primary" }}>
                          {command.label}
                        </Typography>
                      }
                    />
                    <Box sx={{ color: "text.disabled", display: "grid", placeItems: "center" }}>
                      <Icon name="arrow" size={15} />
                    </Box>
                  </ListItemButton>
                  </Fragment>
                );
              })}
            </List>
          ) : (
            <Typography
              sx={{
                py: 3,
                textAlign: "center",
                fontSize: "13px",
                color: "text.secondary",
              }}
            >
              No matching commands
            </Typography>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
