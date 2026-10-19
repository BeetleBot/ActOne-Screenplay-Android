import { FormControlLabel, Switch } from "@mui/material";

interface PdfOptionProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function PdfOption({ label, checked, onChange }: PdfOptionProps) {
  return <FormControlLabel
    label={label}
    labelPlacement="start"
    sx={{ m: 0, minHeight: 56, width: "100%", justifyContent: "space-between", gap: 2,
      "& .MuiFormControlLabel-label": { fontSize: 14 } }}
    control={<Switch checked={checked} onChange={(_, value) => onChange(value)} />}
  />;
}
