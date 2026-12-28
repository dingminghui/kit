import type { Border, Color, Font, Style } from "exceljs";
import type { CellStyle } from "../types.js";

const theme = [
  "FFFFFF",
  "000000",
  "E7E6E6",
  "44546A",
  "4472C4",
  "ED7D31",
  "A5A5A5",
  "FFC000",
  "5B9BD5",
  "70AD47",
  "0563C1",
  "954F72",
];

function color(value?: Partial<Color> & { tint?: number }) {
  if (!value) return;
  const hex = value.argb?.slice(-6) ?? theme[value.theme ?? -1];
  if (!hex || !/^[\da-f]{6}$/i.test(hex)) return;
  const tint = Math.max(-1, Math.min(1, value.tint ?? 0));
  if (!tint) return "#" + hex;
  const channels = [0, 2, 4].map((index) => {
    const c = parseInt(hex.slice(index, index + 2), 16);
    return Math.round(tint < 0 ? c * (1 + tint) : c + (255 - c) * tint);
  });
  return `rgb(${channels.join(",")})`;
}

function border(edge?: Partial<Border>) {
  if (!edge?.style) return;
  let width = 1;
  let line = "solid";
  if (edge.style.startsWith("medium")) width = 2;
  if (edge.style === "thick" || edge.style === "double") width = 3;
  if (/dash/i.test(edge.style)) line = "dashed";
  if (edge.style === "dotted" || edge.style === "hair") line = "dotted";
  if (edge.style === "double") line = "double";
  return `${width}px ${line} ${color(edge.color) ?? "currentColor"}`;
}

export function fontStyle(font?: Partial<Font>): CellStyle {
  if (!font) return {};
  const decorations = [];
  if (font.strike) decorations.push("line-through");
  if (font.underline && font.underline !== "none") decorations.push("underline");
  return {
    color: color(font.color),
    fontFamily: font.name,
    fontWeight: font.bold ? "bold" : undefined,
    fontStyle: font.italic ? "italic" : undefined,
    fontSize: font.size ? (font.size * 4) / 3 : undefined,
    textDecoration: decorations.join(" ") || undefined,
  };
}

export function cellStyle(style: Partial<Style>, numeric: boolean): CellStyle {
  const { alignment, fill, font, border: edges } = style;
  const css = fontStyle(font);
  if (fill?.type === "pattern" && fill.pattern !== "none")
    css.backgroundColor = color(fill.fgColor) ?? color(fill.bgColor);
  // 表格主题可能单独提供底色。缺失时避免白色表头或深色模式下的黑字不可见。
  if (!css.backgroundColor && css.color?.toUpperCase() === "#FFFFFF") {
    css.backgroundColor = "var(--primary)";
    css.color = "var(--primary-foreground)";
  }
  if (!css.backgroundColor && css.color === "#000000") css.color = "var(--foreground)";
  if (edges) {
    css.borderLeft = border(edges.left);
    css.borderRight = border(edges.right);
    css.borderTop = border(edges.top);
    css.borderBottom = border(edges.bottom);
  }
  const horizontal = alignment?.horizontal;
  if (horizontal === "center" || horizontal === "centerContinuous") css.textAlign = "center";
  else if (horizontal === "left" || horizontal === "right" || horizontal === "justify")
    css.textAlign = horizontal;
  else if (numeric) css.textAlign = "right";
  if (alignment?.vertical === "bottom") css.justifyContent = "flex-end";
  if (alignment?.vertical === "top") css.justifyContent = "flex-start";
  if (alignment?.wrapText) css.whiteSpace = "pre-wrap";
  return css;
}
