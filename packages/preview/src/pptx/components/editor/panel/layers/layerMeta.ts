import type { LucideIcon } from "lucide-react";
import { BarChart3, Film, Folder, Image, Shapes, Sigma, Table, Type, Volume2 } from "lucide-react";
import type { EditableElement } from "../../../../types.js";
import { extractPlainText } from "../../../../utils/sanitize.js";

export function elementIcon(type: EditableElement["type"]): LucideIcon {
  switch (type) {
    case "text":
      return Type;
    case "shape":
      return Shapes;
    case "image":
      return Image;
    case "table":
      return Table;
    case "chart":
      return BarChart3;
    case "group":
    case "diagram":
      return Folder;
    case "math":
      return Sigma;
    case "audio":
      return Volume2;
    case "video":
      return Film;
    default:
      return Shapes;
  }
}

export function elementLabel(item: EditableElement): string {
  if (item.type === "text" || item.type === "shape") {
    const text = extractPlainText(item.content).replace(/\s+/g, " ").trim();
    if (text) return text.slice(0, 22);
    return item.name || (item.type === "text" ? "文本框" : "形状");
  }
  if (item.name) return item.name;
  switch (item.type) {
    case "image":
      return "图片";
    case "table":
      return `表格 (${item.data.length}×${item.colWidths.length})`;
    case "chart":
      return "图表";
    case "group":
      return `组合 (${item.elements.length})`;
    case "diagram":
      return `图示 (${item.elements.length})`;
    case "math":
      return "公式";
    case "audio":
      return "音频";
    case "video":
      return "视频";
    default:
      return "元素";
  }
}
