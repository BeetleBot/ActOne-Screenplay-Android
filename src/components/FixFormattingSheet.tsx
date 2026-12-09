import { Sheet } from "./Sheet";
import { Icon } from "./Icons";
import type { FixFormattingReport } from "../utils/fixFormatting";
import "./fixFormattingSheet.css";

interface FixFormattingSheetProps {
  open: boolean;
  onClose: () => void;
  report: FixFormattingReport | null;
}

export function FixFormattingSheet({ open, onClose, report }: FixFormattingSheetProps) {
  if (!open || !report) return null;
  const stats = [
    { label: "Lines Removed", count: report.linesRemoved },
    { label: "Dialogue Blank Lines Collapsed", count: report.dialogueSpacesCleaned },
    { label: "Syntax Prefixes Trimmed", count: report.syntaxPrefixesTrimmed },
    { label: "Inline Note Spaces Trimmed", count: report.notesTrimmed },
  ];

  return (
    <Sheet label="Fix Formatting Result" onClose={onClose}>
      <div className="format-result">
        <div className="format-result-summary">
          <span className="format-result-icon"><Icon name="check" size={22} /></span>
          <div>
            <strong>{report.totalChanges > 0 ? "Format Cleaned & Fixed" : "Already Clean"}</strong>
            <p>{report.totalChanges > 0
              ? `${report.totalChanges} total layout adjustment${report.totalChanges === 1 ? "" : "s"} applied.`
              : "Your screenplay matches all industry formatting rules."}</p>
          </div>
        </div>
        <dl className="format-result-stats">
          {stats.map(({ label, count }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd className={count ? "format-result-changed" : undefined}>{count}</dd>
            </div>
          ))}
        </dl>
        <button className="format-result-done" type="button" onClick={onClose}>Done</button>
      </div>
    </Sheet>
  );
}
