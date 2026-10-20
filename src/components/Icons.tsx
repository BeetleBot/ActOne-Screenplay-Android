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
  type IconProps as PhosphorProps,
} from "@phosphor-icons/react";

export type IconName =
  | "activity"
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
