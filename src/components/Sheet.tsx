import { useEffect, type ReactNode } from "react";
import { Box, Drawer } from "@mui/material";

interface SheetProps {
  label: string;
  children: ReactNode;
  onClose: () => void;
}

export function Sheet({ label, children, onClose }: SheetProps) {
  useEffect(() => {
    const handleBackPressed = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    window.addEventListener("actone:back-pressed", handleBackPressed);
    return () => window.removeEventListener("actone:back-pressed", handleBackPressed);
  }, [onClose]);

  return (
    <Drawer
      anchor="bottom"
      open
      onClose={onClose}
      slotProps={{
        paper: {
          elevation: 0,
          sx: {
            borderTopLeftRadius: "18px",
            borderTopRightRadius: "18px",
            border: "1px solid",
            borderColor: "divider",
            bgcolor: "background.paper",
            maxWidth: 600,
            mx: "auto",
            p: 2.5,
            pb: "max(20px, env(safe-area-inset-bottom))",
            boxShadow: "0 -8px 32px rgba(0, 0, 0, 0.12)",
          },
        },
      }}
      aria-label={label}
    >
      <Box sx={{ width: "100%" }}>
        {children}
      </Box>
    </Drawer>
  );
}
