interface IconProps { name: "activity" | "command" | "all" | "close" | "undo" | "redo" | "file" | "arrow" | "plus" | "folder"; size?: number }
const paths: Record<IconProps["name"], string> = {
  activity: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",
  command: "m5 6 5 6-5 6 M13 18h6",
  all: "M8 6h12 M8 12h12 M8 18h12 M4 6h.01 M4 12h.01 M4 18h.01",
  close: "m6 6 12 12 M18 6 6 18",
  undo: "M9 6 4 11l5 5 M4 11h10a6 6 0 0 1 0 12",
  redo: "m15 6 5 5-5 5 M20 11H10a6 6 0 0 0 0 12",
  file: "M14 3H5v18h14V8z M14 3v5h5 M8 12h8 M8 16h6",
  arrow: "M4 12h16 m-6-6 6 6-6 6",
  plus: "M12 5v14 M5 12h14",
  folder: "M3 7v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2z",
};
export function Icon({ name, size = 20 }: IconProps) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
