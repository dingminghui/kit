import type { ChainedCommands } from "@tiptap/react";
import type { LucideIcon } from "lucide-react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  Bold,
  Italic,
  List,
  ListOrdered,
  Strikethrough,
  Underline,
} from "lucide-react";

export type TextFormat = (chain: ChainedCommands) => ChainedCommands;

export const TEXT_MARKS: [string, string, LucideIcon, TextFormat][] = [
  ["bold", "加粗", Bold, (c) => c.toggleBold()],
  ["italic", "斜体", Italic, (c) => c.toggleItalic()],
  ["underline", "下划线", Underline, (c) => c.toggleUnderline()],
  ["strike", "删除线", Strikethrough, (c) => c.toggleStrike()],
  ["bulletList", "无序列表", List, (c) => c.toggleBulletList()],
  ["orderedList", "有序列表", ListOrdered, (c) => c.toggleOrderedList()],
];

export const TEXT_ALIGNMENTS: [string, string, LucideIcon][] = [
  ["left", "左对齐", AlignLeft],
  ["center", "居中对齐", AlignCenter],
  ["right", "右对齐", AlignRight],
  ["justify", "两端对齐", AlignJustify],
];

export const VERTICAL_ALIGNMENTS: [string, string, LucideIcon][] = [
  ["top", "顶端对齐", AlignVerticalJustifyStart],
  ["mid", "垂直居中", AlignVerticalJustifyCenter],
  ["down", "底端对齐", AlignVerticalJustifyEnd],
];

export const DEFAULT_FONTS = [
  "Microsoft YaHei",
  "PingFang SC",
  "Source Han Sans SC",
  "SimSun",
  "Calibri",
  "Arial",
  "Georgia",
];

export const LINE_HEIGHT_OPTIONS = [
  { value: "", label: "默认" },
  { value: "1", label: "1.0" },
  { value: "1.15", label: "1.15" },
  { value: "1.25", label: "1.25" },
  { value: "1.5", label: "1.5" },
  { value: "1.75", label: "1.75" },
  { value: "2", label: "2.0" },
];
