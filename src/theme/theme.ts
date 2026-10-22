import { createTheme } from "@mui/material/styles";
import type { ColorMode, PaletteColors } from "./palettes";

export function createAppTheme(mode: ColorMode, colors: PaletteColors) { return createTheme({
  palette: {
    mode,
    primary: {
      main: colors.accent,
      contrastText: colors.onAccent,
    },
    secondary: {
      main: colors.muted,
      contrastText: colors.onAccent,
    },
    background: {
      default: colors.app,
      paper: colors.surface,
    },
    text: {
      primary: colors.text,
      secondary: colors.muted,
      disabled: colors.muted,
    },
    divider: "transparent",
    action: {
      hover: colors.hover,
      selected: colors.selection,
    },
  },
  shape: {
    borderRadius: 8,
  },
  typography: {
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    button: {
      textTransform: "none",
      fontWeight: 600,
    },
  },
  components: {
    MuiButtonBase: {
      defaultProps: {
        disableRipple: true,
      },
    },
    MuiToggleButton: { styleOverrides: { root: { border: 0 } } },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 8,
          textTransform: "none",
          fontWeight: 600,
          transition: "background-color 0.15s ease-in-out",
        },
        contained: {
          backgroundColor: colors.accent,
          color: colors.onAccent,
          "&:hover": {
            backgroundColor: colors.accent,
          },
        },
        outlined: {
          border: 0,
          borderColor: colors.strong,
          color: colors.text,
          "&:hover": {
            backgroundColor: colors.hover,
            borderColor: colors.strong,
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 0,
          backgroundColor: colors.app,
          color: colors.text,
        },
      },
    },
    MuiPopover: {
      styleOverrides: {
        paper: {
          backgroundColor: colors.surface,
          color: colors.text,
          borderRadius: 14,
          border: 0,
          boxShadow: "0 -8px 36px rgba(0, 0, 0, 0.16), 0 -2px 8px rgba(0, 0, 0, 0.06)",
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          backgroundColor: colors.surface,
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        root: {
          minHeight: 48,
          borderBottom: 0,
        },
        indicator: {
          backgroundColor: colors.accent,
          height: 2,
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontWeight: 600,
          fontSize: 13,
          minHeight: 48,
          color: colors.muted,
          "&.Mui-selected": {
            color: colors.text,
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          backgroundColor: colors.surface,
          "& .MuiOutlinedInput-notchedOutline": {
            border: 0,
            borderColor: colors.strong,
          },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: colors.strong,
          },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: colors.accent,
            borderWidth: 0,
          },
        },
        input: {
          padding: "12px 14px",
          fontSize: 14,
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontSize: 14,
          color: colors.muted,
          "&.Mui-focused": {
            color: colors.text,
          },
        },
      },
    },
    MuiRadio: {
      styleOverrides: {
        root: {
          color: colors.muted,
          "&.Mui-checked": {
            color: colors.text,
          },
        },
      },
    },
    MuiCheckbox: {
      styleOverrides: {
        root: {
          color: colors.muted,
          "&.Mui-checked": {
            color: colors.text,
          },
        },
      },
    },
    MuiSwitch: {
      styleOverrides: {
        root: {
          width: 50,
          height: 32,
          padding: 0,
          display: "flex",
        },
        switchBase: {
          padding: 4,
          color: colors.surface,
          "&.Mui-checked": {
            transform: "translateX(18px)",
            color: colors.onAccent,
            "& + .MuiSwitch-track": {
              backgroundColor: colors.accent,
              opacity: 1,
            },
          },
        },
        thumb: {
          width: 24,
          height: 24,
          boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
        },
        track: {
          borderRadius: 16,
          opacity: 1,
          backgroundColor: colors.strong,
          boxSizing: "border-box",
        },
      },
    },
  },
});

}
