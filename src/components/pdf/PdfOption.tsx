import { ToggleSwitch } from "../ToggleSwitch";

interface PdfOptionProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function PdfOption({ label, checked, onChange }: PdfOptionProps) {
  return (
    <label className="screenplay-option-row">
      <span className="screenplay-option-label">{label}</span>
      <ToggleSwitch label={label} checked={checked} onChange={onChange} />
    </label>
  );
}
