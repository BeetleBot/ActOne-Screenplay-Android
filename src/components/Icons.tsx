import React from "react";
import {
  CaretLeft,
  CaretDown,
  Gear,
  Sidebar,
  DotsThreeCircle,
  Plus,
  X,
  FolderOpen,
  FileText,
  ArrowRight,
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
  type IconProps as PhosphorProps,
} from "@phosphor-icons/react";

export type IconName =
  | "activity"
  | "navigator"
  | "markers"
  | "notepad"
  | "parking"
  | "search"
  | "filters"
  | "more"
  | "copy"
  | "check"
  | "info"
  | "move"
  | "command"
  | "all"
  | "close"
  | "undo"
  | "redo"
  | "file"
  | "arrow"
  | "plus"
  | "folder"
  | "chevronLeft"
  | "chevronDown"
  | "settings"
  | "sidebar"
  | "dotsThreeCircle";

interface IconProps {
  name: IconName;
  size?: number;
  weight?: PhosphorProps["weight"];
  className?: string;
}

const iconComponents: Record<IconName, React.ComponentType<PhosphorProps>> = {
  activity: DotsThreeCircle,
  navigator: Rows,
  markers: CheckSquareOffset,
  notepad: FilePlus,
  parking: Garage,
  search: MagnifyingGlass,
  filters: Faders,
  more: DotsThree,
  copy: Copy,
  check: Check,
  info: Info,
  move: ArrowsDownUp,
  dotsThreeCircle: DotsThreeCircle,
  command: Command,
  all: ListBullets,
  close: X,
  undo: ArrowCounterClockwise,
  redo: ArrowClockwise,
  file: FileText,
  arrow: ArrowRight,
  plus: Plus,
  folder: FolderOpen,
  chevronLeft: CaretLeft,
  chevronDown: CaretDown,
  settings: Gear,
  sidebar: Sidebar,
};

export function Icon({ name, size = 20, weight = "regular", className }: IconProps) {
  const Component = iconComponents[name];
  if (!Component) return null;
  return <Component size={size} weight={weight} className={className} aria-hidden="true" />;
}
