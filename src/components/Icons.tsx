import React from "react";
import {
  DotsSixVertical,
  CaretLeft,
  CaretDown,
  CaretUp,
  ArrowUp,
  ArrowDown,
  Gear,
  Sidebar,
  DotsThreeCircle,
  Plus,
  X,
  FolderOpen,
  FileText,
  ArrowRight,
  ArrowLineDown,
  DiscordLogo,
  ArrowCounterClockwise,
  ArrowClockwise,
  Command,
  ListBullets,
  Rows,
  CheckSquareOffset,
  FilePlus,
  Garage,
  MagnifyingGlass,
  Faders,
  DotsThree,
  Copy,
  Check,
  Info,
  ArrowsDownUp,
  ArrowsLeftRight,
  Trash,
  ClipboardText,
  Circle,
  CheckCircle,
  ChartBar,
  UsersThree,
  GlobeHemisphereWest,
  Palette,
  PencilSimple,
  type IconProps as PhosphorProps,
} from "@phosphor-icons/react";

export type IconName =
  | "drag"
  | "activity"
  | "navigator"
  | "markers"
  | "notepad"
  | "parking"
  | "tasks"
  | "circle"
  | "checkCircle"
  | "search"
  | "filters"
  | "more"
  | "copy"
  | "check"
  | "info"
  | "move"
  | "replace"
  | "trash"
  | "command"
  | "all"
  | "close"
  | "undo"
  | "redo"
  | "file"
  | "arrow"
  | "import"
  | "discord"
  | "plus"
  | "folder"
  | "chevronLeft"
  | "chevronDown"
  | "chevronUp"
  | "arrowUp"
  | "arrowDown"
  | "settings"
  | "sidebar"
  | "dotsThreeCircle"
  | "chartBar"
  | "cast"
  | "world"
  | "palette"
  | "edit";

interface IconProps {
  name: IconName;
  size?: number;
  weight?: PhosphorProps["weight"];
  className?: string;
}

const iconComponents: Record<IconName, React.ComponentType<PhosphorProps>> = {
  drag: DotsSixVertical,
  activity: DotsThreeCircle,
  navigator: Rows,
  markers: CheckSquareOffset,
  notepad: FilePlus,
  parking: Garage,
  tasks: ClipboardText,
  circle: Circle,
  checkCircle: CheckCircle,
  search: MagnifyingGlass,
  filters: Faders,
  more: DotsThree,
  copy: Copy,
  check: Check,
  info: Info,
  move: ArrowsDownUp,
  replace: ArrowsLeftRight,
  trash: Trash,
  dotsThreeCircle: DotsThreeCircle,
  command: Command,
  all: ListBullets,
  close: X,
  undo: ArrowCounterClockwise,
  redo: ArrowClockwise,
  file: FileText,
  arrow: ArrowRight,
  import: ArrowLineDown,
  discord: DiscordLogo,
  plus: Plus,
  folder: FolderOpen,
  chevronLeft: CaretLeft,
  chevronUp: CaretUp,
  arrowUp: ArrowUp,
  arrowDown: ArrowDown,
  chevronDown: CaretDown,
  settings: Gear,
  sidebar: Sidebar,
  chartBar: ChartBar,
  cast: UsersThree,
  world: GlobeHemisphereWest,
  palette: Palette,
  edit: PencilSimple,
};

export function Icon({ name, size = 20, weight = "regular", className }: IconProps) {
  const Component = iconComponents[name];
  if (!Component) return null;
  return <Component size={size} weight={weight} className={className} aria-hidden="true" />;
}
