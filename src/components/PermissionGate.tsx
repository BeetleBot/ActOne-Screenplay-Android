import { Box, Button, Paper, Typography } from "@mui/material";
import { Icon } from "./Icons";
import { ThemeLogo } from "./ThemeLogo";
import "./permissionGate.css";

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
      <Box className="permission-gate-header" sx={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", mt: 2, mb: 0.5 }}>
        <Box
          className="permission-gate-logo"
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
        <Typography className="permission-gate-title" sx={{ fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em", color: "text.primary" }}>
          Storage Access Required
        </Typography>
        <Typography className="permission-gate-subtitle" sx={{ fontSize: 13, color: "text.secondary", mt: 0.5 }}>
          ActOne saves and reads your screenplays directly on your device.
        </Typography>
      </Box>

      <Paper
        elevation={0}
        className="permission-gate-card"
        sx={{
          borderRadius: "14px",
          border: 0,
          borderColor: "divider",
          overflow: "hidden",
          boxShadow: "0 4px 20px -2px rgba(0, 0, 0, 0.06), 0 1px 4px -1px rgba(0, 0, 0, 0.03)",
          p: 2.5,
        }}
      >
        <Box sx={{ mb: 2.5 }}>
          <Typography className="permission-gate-section-title" sx={{ fontSize: 14, fontWeight: 600, color: "text.primary", lineHeight: 1.3 }}>
            Full File Access
          </Typography>
          <Typography className="permission-gate-section-body" sx={{ fontSize: 12.5, color: "text.secondary", mt: 0.5, lineHeight: 1.5 }}>
            To open files from your storage (including Downloads) and automatically save your screenplay changes without losing work, please grant storage permission.
          </Typography>
        </Box>

        <Button
          variant="contained"
          fullWidth
          className="permission-gate-button"
          onClick={onRequest}
          disabled={busy}
          endIcon={<Icon name="arrow" size={16} />}
          sx={{
            borderRadius: "10px",
            py: 1.25,
            fontSize: 13.5,
            fontWeight: 600,
            bgcolor: "var(--accent-color)",
            color: "var(--on-accent)",
            "&:hover": { bgcolor: "var(--accent-color)" },
            boxShadow: "0 2px 8px rgba(0, 0, 0, 0.12)",
          }}
        >
          Grant Storage Access
        </Button>
      </Paper>

      <Box className="permission-gate-footer" sx={{ mt: "auto", pt: 1, textAlign: "center" }}>
        <Typography sx={{ fontSize: 11.5, color: "text.secondary", lineHeight: 1.6, maxWidth: 360, mx: "auto" }}>
          Your screenplay drafts remain strictly private on this device. ActOne never uploads your files to external servers.
        </Typography>
      </Box>
    </Box>
  );
}
