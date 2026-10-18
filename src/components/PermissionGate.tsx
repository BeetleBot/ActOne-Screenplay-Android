import { Box, Button, Paper, Typography } from "@mui/material";
import { Icon } from "./Icons";
import { ThemeLogo } from "./ThemeLogo";

interface PermissionGateProps {
  onRequest: () => void;
  busy?: boolean;
}

export function PermissionGate({ onRequest, busy }: PermissionGateProps) {
  return (
    <Box
      component="main"
      className="welcome permission-gate"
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
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", mt: 2, mb: 0.5 }}>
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
          Storage Access Required
        </Typography>
        <Typography sx={{ fontSize: 13, color: "text.secondary", mt: 0.5 }}>
          ActOne saves and reads your screenplays directly on your device.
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
          p: 2.5,
        }}
      >
        <Box sx={{ mb: 2.5 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 600, color: "text.primary", lineHeight: 1.3 }}>
            Full File Access
          </Typography>
          <Typography sx={{ fontSize: 12.5, color: "text.secondary", mt: 0.5, lineHeight: 1.5 }}>
            To open files from your storage (including Downloads) and automatically save your screenplay changes without losing work, please grant storage permission.
          </Typography>
        </Box>

        <Button
          variant="contained"
          fullWidth
          onClick={onRequest}
          disabled={busy}
          endIcon={<Icon name="arrow" size={16} />}
          sx={{
            borderRadius: "10px",
            py: 1.25,
            fontSize: 13.5,
            fontWeight: 600,
            bgcolor: "#18181b",
            color: "#ffffff",
            "&:hover": { bgcolor: "#27272a" },
            boxShadow: "0 2px 8px rgba(0, 0, 0, 0.12)",
          }}
        >
          Grant Storage Access
        </Button>
      </Paper>

      <Box sx={{ mt: "auto", pt: 1, textAlign: "center" }}>
        <Typography sx={{ fontSize: 11.5, color: "text.secondary", lineHeight: 1.6, maxWidth: 360, mx: "auto" }}>
          Your screenplay drafts remain strictly private on this device. ActOne never uploads your files to external servers.
        </Typography>
      </Box>
    </Box>
  );
}
