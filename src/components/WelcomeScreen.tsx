import { Box, Button, Divider, IconButton, Paper, Typography } from "@mui/material";
import type { RecentProject } from "../document/storage";
import { Icon } from "./Icons";
import { ThemeLogo } from "./ThemeLogo";

interface WelcomeScreenProps {
  recent: RecentProject[];
  onNew: () => void;
  onOpen: () => void;
  onImport: () => void;
  onRecent: (id: string) => void;
  onRemoveRecent?: (id: string) => void;
  busy: boolean;
}

function formatRelativeDate(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(diff / 86_400_000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function WelcomeScreen({ recent, onNew, onOpen, onImport, onRecent, onRemoveRecent, busy }: WelcomeScreenProps) {
  return (
    <Box
      component="main"
      className="welcome"
      sx={{
        height: "var(--app-height, 100dvh)",
        overflowY: "auto",
        maxWidth: 480,
        mx: "auto",
        px: 2.5,
        pt: "max(32px, env(safe-area-inset-top))",
        pb: "max(32px, env(safe-area-inset-bottom))",
        display: "flex",
        flexDirection: "column",
        gap: 2.5,
      }}
    >
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", mt: 1, mb: 0.5 }}>
        <Box
          sx={{
            width: 76,
            height: 76,
            color: "text.primary",
            mb: 1.75,
            filter: "drop-shadow(0 6px 16px rgba(0, 0, 0, 0.12))",
          }}
        >
          <ThemeLogo size={76} />
        </Box>
        <Typography sx={{ fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em", color: "text.primary" }}>
          ActOne Screenplay
        </Typography>
        <Typography sx={{ fontSize: 13, color: "text.secondary", mt: 0.5 }}>
          A quiet space to write your screenplay.
        </Typography>
      </Box>

      <Paper
        elevation={0}
        sx={{
          borderRadius: "14px",
          border: "1px solid",
          borderColor: "divider",
          overflow: "hidden",
          boxShadow: "0 4px 20px -2px rgba(0, 0, 0, 0.06), 0 1px 4px -1px rgba(0, 0, 0, 0.03)",
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            px: 2.5,
            py: 2,
            gap: 2,
          }}
        >
          <Box sx={{ pr: 1, flex: 1 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: "text.primary", lineHeight: 1.3 }}>
              New Project
            </Typography>
            <Typography sx={{ fontSize: 12, color: "text.secondary", mt: 0.3 }}>
              Create a blank screenplay project.
            </Typography>
          </Box>
          <Button
            variant="contained"
            onClick={onNew}
            disabled={busy}
            aria-label="New project"
            endIcon={<Icon name="plus" size={16} />}
            sx={{
              borderRadius: "20px",
              px: 2.25,
              py: 0.75,
              fontSize: 12.5,
              fontWeight: 600,
              bgcolor: "#18181b",
              color: "#ffffff",
              "&:hover": { bgcolor: "#27272a" },
              flexShrink: 0,
            }}
          >
            Create
          </Button>
        </Box>

        <Divider />

        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            px: 2.5,
            py: 2,
            gap: 2,
          }}
        >
          <Box sx={{ pr: 1, flex: 1 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: "text.primary", lineHeight: 1.3 }}>
              Open Project
            </Typography>
            <Typography sx={{ fontSize: 12, color: "text.secondary", mt: 0.3 }}>
              Open an existing .actone project.
            </Typography>
          </Box>
          <Button
            variant="outlined"
            onClick={onOpen}
            disabled={busy}
            aria-label="Open .actone"
            endIcon={<Icon name="folder" size={16} />}
            sx={{
              borderRadius: "20px",
              px: 2.25,
              py: 0.75,
              fontSize: 12.5,
              fontWeight: 600,
              borderColor: "divider",
              color: "text.primary",
              "&:hover": { bgcolor: "action.hover", borderColor: "text.secondary" },
              flexShrink: 0,
            }}
          >
            Open
          </Button>
        </Box>
        <Divider />
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: 2.5, py: 2, gap: 2 }}>
          <Box sx={{ pr: 1, flex: 1 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Import Screenplay</Typography>
            <Typography sx={{ fontSize: 12, color: "text.secondary", mt: 0.3 }}>
              PDF, Fountain, FDX, or Fade In.
            </Typography>
          </Box>
          <Button variant="outlined" onClick={onImport} disabled={busy} aria-label="Import screenplay"
            endIcon={<Icon name="file" size={16} />}
            sx={{ borderRadius: "20px", px: 2.25, py: 0.75, fontSize: 12.5, fontWeight: 600,
              borderColor: "divider", color: "text.primary", flexShrink: 0 }}>
            Import
          </Button>
        </Box>
      </Paper>

      <Paper
        elevation={0}
        sx={{
          borderRadius: "14px",
          border: "1px solid",
          borderColor: "divider",
          overflow: "hidden",
          boxShadow: "0 4px 20px -2px rgba(0, 0, 0, 0.06), 0 1px 4px -1px rgba(0, 0, 0, 0.03)",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: 2.5, pt: 2, pb: 1 }}>
          <Typography sx={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "text.secondary" }}>
            RECENT PROJECTS
          </Typography>
          {recent.length > 0 && (
            <Typography sx={{ fontSize: 11, fontWeight: 600, px: 1, py: 0.2, borderRadius: "9999px", bgcolor: "action.hover", color: "text.secondary" }}>
              {recent.length}
            </Typography>
          )}
        </Box>

        {recent.length ? (
          <Box sx={{ px: 1, pb: 1 }}>
            {recent.map((item) => (
              <Box
                key={item.id}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  borderRadius: "10px",
                  transition: "background-color 0.15s ease",
                  "&:hover": {
                    bgcolor: "action.hover",
                  },
                }}
              >
                <Box
                  component="button"
                  className="recent-row"
                  onClick={() => onRecent(item.id)}
                  disabled={busy}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.75,
                    flex: 1,
                    minWidth: 0,
                    p: 1.25,
                    border: "none",
                    bgcolor: "transparent",
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  <Box
                    sx={{
                      display: "grid",
                      placeItems: "center",
                      width: 38,
                      height: 38,
                      borderRadius: "8px",
                      bgcolor: "background.default",
                      color: "text.secondary",
                      border: "1px solid",
                      borderColor: "divider",
                      flexShrink: 0,
                    }}
                  >
                    <Icon name="file" size={18} />
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: "text.primary", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {item.name}
                    </Typography>
                    <Typography sx={{ fontSize: 11, color: "text.secondary", mt: 0.3 }}>
                      {formatRelativeDate(item.updatedAt)}
                    </Typography>
                  </Box>
                </Box>
                {onRemoveRecent && (
                  <IconButton
                    aria-label={`Remove ${item.name} from recent`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveRecent(item.id);
                    }}
                    disabled={busy}
                    size="small"
                    sx={{
                      mr: 1,
                      color: "text.secondary",
                      opacity: 0.6,
                      "&:hover": { opacity: 1, color: "error.main", bgcolor: "action.selected" },
                    }}
                  >
                    <Icon name="close" size={15} />
                  </IconButton>
                )}
              </Box>
            ))}
          </Box>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", py: 4.5, px: 2, color: "text.secondary", gap: 1, textAlign: "center" }}>
            <Icon name="file" size={28} />
            <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
              Your local drafts will appear here.
            </Typography>
          </Box>
        )}
      </Paper>

      <Box sx={{ mt: "auto", pt: 1, textAlign: "center" }}>
        <Typography sx={{ fontSize: 11.5, color: "text.secondary", lineHeight: 1.6, maxWidth: 360, mx: "auto" }}>
          Drafts stay safely on this device. Save a .actone copy to keep or move your work.
        </Typography>
      </Box>
    </Box>
  );
}
