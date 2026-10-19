import { createTheme } from "@mui/material/styles";

export const lightTheme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: "#18181b",
      contrastText: "#ffffff",
    },
    secondary: {
      main: "#555555",
      contrastText: "#ffffff",
    },
    background: {
      default: "#f4f4f5",
      paper: "#ffffff",
    },
    text: {
      primary: "#18181b",
      secondary: "rgba(0, 0, 0, 0.54)",
      disabled: "rgba(0, 0, 0, 0.38)",
    },
    divider: "rgba(0, 0, 0, 0.08)",
    action: {
      hover: "rgba(0, 0, 0, 0.04)",
      selected: "rgba(0, 0, 0, 0.08)",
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
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 8,
          textTransform: "none",
          fontWeight: 600,
          transition: "all 0.15s ease-in-out",
        },
        contained: {
          backgroundColor: "#18181b",
          color: "#ffffff",
          "&:hover": {
            backgroundColor: "#27272a",
          },
        },
        outlined: {
          borderColor: "rgba(0, 0, 0, 0.12)",
          color: "#18181b",
          "&:hover": {
            backgroundColor: "rgba(0, 0, 0, 0.04)",
            borderColor: "rgba(0, 0, 0, 0.2)",
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 0,
          backgroundColor: "#f4f4f5",
          color: "#18181b",
        },
      },
    },
    MuiPopover: {
      styleOverrides: {
        paper: {
          backgroundColor: "#ffffff",
          color: "#18181b",
          borderRadius: 14,
          border: "1px solid rgba(0, 0, 0, 0.08)",
          boxShadow: "0 -8px 36px rgba(0, 0, 0, 0.16), 0 -2px 8px rgba(0, 0, 0, 0.06)",
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          backgroundColor: "#ffffff",
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        root: {
          minHeight: 48,
          borderBottom: "1px solid rgba(0, 0, 0, 0.08)",
        },
        indicator: {
          backgroundColor: "#18181b",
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
          color: "rgba(0, 0, 0, 0.54)",
          "&.Mui-selected": {
            color: "#18181b",
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          backgroundColor: "#ffffff",
          "& .MuiOutlinedInput-notchedOutline": {
            borderColor: "rgba(0, 0, 0, 0.15)",
          },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: "rgba(0, 0, 0, 0.35)",
          },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: "#18181b",
            borderWidth: 1.5,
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
          color: "rgba(0, 0, 0, 0.54)",
          "&.Mui-focused": {
            color: "#18181b",
          },
        },
      },
    },
    MuiRadio: {
      styleOverrides: {
        root: {
          color: "rgba(0, 0, 0, 0.54)",
          "&.Mui-checked": {
            color: "#18181b",
          },
        },
      },
    },
    MuiCheckbox: {
      styleOverrides: {
        root: {
          color: "rgba(0, 0, 0, 0.54)",
          "&.Mui-checked": {
            color: "#18181b",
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
          "&.Mui-checked": {
            transform: "translateX(18px)",
            color: "#ffffff",
            "& + .MuiSwitch-track": {
              backgroundColor: "#18181b",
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
          backgroundColor: "rgba(0, 0, 0, 0.2)",
          boxSizing: "border-box",
        },
      },
    },
  },
});
