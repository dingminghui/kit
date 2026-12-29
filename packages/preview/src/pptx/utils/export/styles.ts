import type PptxGenJS from "pptxgenjs";
import type { Fill, Shadow } from "pptxtojson";
import type { TextElement } from "../../types.js";
import { normalizeColor } from "../htmlToRuns.js";

export const pxToIn = (value: number) => value / 72;
export type Warn = (message: string) => void;

export function verticalAlign(value: string): PptxGenJS.VAlign {
  if (value === "mid" || value === "middle") return "middle";
  if (value === "down" || value === "bottom") return "bottom";
  return "top";
}

export function solidFill(fill: Fill | null, warn: Warn) {
  if (!fill) return;
  switch (fill.type) {
    case "color":
      return normalizeColor(fill.value);
    case "gradient":
      warn("渐变填充已简化为纯色");
      return normalizeColor(fill.value.colors[0]?.color);
    case "pattern":
      warn("图案填充已简化为纯色");
      return (
        normalizeColor(fill.value.foregroundColor) ?? normalizeColor(fill.value.backgroundColor)
      );
    case "image":
      warn("形状的图片填充未导出");
  }
}

export function outline(item: TextElement): PptxGenJS.ShapeLineProps {
  const color = normalizeColor(item.borderColor);
  if (!color || color.transparency === 100 || !item.borderWidth) return { type: "none" };
  const dash = { solid: "solid", dashed: "dash", dotted: "sysDot" } as const;
  const line: PptxGenJS.ShapeLineProps = {
    ...color,
    width: item.borderWidth,
    dashType: dash[item.borderType],
  };
  if (item.type === "shape") {
    line.beginArrowType = item.headEnd?.type;
    line.endArrowType = item.tailEnd?.type;
  }
  return line;
}

export function shadowProps(shadow?: Shadow): PptxGenJS.ShadowProps | undefined {
  if (!shadow) return;
  const color = normalizeColor(shadow.color);
  if (!color || color.transparency === 100) return;
  return {
    type: "outer",
    color: color.color,
    opacity: 1 - color.transparency / 100,
    blur: shadow.blur,
    offset: Math.hypot(shadow.h, shadow.v),
    angle: ((Math.atan2(shadow.v, shadow.h) * 180) / Math.PI + 360) % 360,
  };
}
