import { Switch } from "@mui/material";

interface PdfOptionProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function PdfOption({ label, checked, onChange }: PdfOptionProps) {
  return (
    <div className="screenplay-option-row" style={{ margin: 0 }}>
      <span className="screenplay-option-label">{label}</span>
      <Switch checked={checked} onChange={(_, value) => onChange(value)} />
    </div>
  );
}
