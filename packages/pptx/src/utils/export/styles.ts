import type PptxGenJS from "pptxgenjs";
import type { Fill, GradientFill, Shadow } from "pptxtojson";
import type { PptxExportWarningSeverity, TextElement } from "../../types.js";
import { normalizeColor } from "../htmlToRuns.js";

export const pxToIn = (value: number) => value / 72;
export type Warn = (message: string, code: string, severity: PptxExportWarningSeverity) => void;

type DashType = NonNullable<PptxGenJS.ShapeLineProps["dashType"]>;
type ArrowType = NonNullable<PptxGenJS.ShapeLineProps["beginArrowType"]>;

const DASH_ARRAY_MAP: Record<string, DashType> = {
  "0": "solid",
  "5": "dash",
  "5,5,1,5": "dashDot",
  "1,5": "sysDot",
  "2,5": "sysDot",
  "10,5": "lgDash",
  "10,5,1,5": "lgDashDot",
  "10,5,1,5,1,5": "lgDashDotDot",
  "5,2": "sysDash",
  "5,2,1,5": "dashDot",
  "5,2,1,5,1,5": "lgDashDotDot",
};

const DASH_TYPE_MAP: Record<string, DashType> = {
  solid: "solid",
  dashed: "dash",
  dash: "dash",
  dotted: "sysDot",
  dot: "sysDot",
  sysdot: "sysDot",
  sysdash: "sysDash",
  dashdot: "dashDot",
  sysdashdot: "dashDot",
  lgdash: "lgDash",
  lgdashdot: "lgDashDot",
  lgdashdotdot: "lgDashDotDot",
  sysdashdotdot: "lgDashDotDot",
};

const ARROW_TYPE_MAP: Record<string, ArrowType> = {
  none: "none",
  arrow: "arrow",
  open: "arrow",
  diamond: "diamond",
  oval: "oval",
  circle: "oval",
  stealth: "stealth",
  classic: "stealth",
  triangle: "triangle",
  block: "triangle",
};

export function verticalAlign(value: string): PptxGenJS.VAlign {
  if (value === "mid" || value === "middle") return "middle";
  if (value === "down" || value === "bottom") return "bottom";
  return "top";
}

function pickMiddleGradientColor(fill: GradientFill) {
  const stops = fill.value.colors
    .map((stop, index) => ({
      pos: Number.isFinite(parseFloat(stop.pos)) ? parseFloat(stop.pos) : index,
      color: normalizeColor(stop.color),
    }))
    .filter(
      (stop): stop is { pos: number; color: NonNullable<ReturnType<typeof normalizeColor>> } =>
        Boolean(stop.color),
    )
    .sort((a, b) => a.pos - b.pos);
  if (!stops.length) return undefined;
  return stops[Math.floor(stops.length / 2)].color;
}

export function solidFill(fill: Fill | null, warn: Warn) {
  if (!fill) return;
  switch (fill.type) {
    case "color":
      return normalizeColor(fill.value);
    case "gradient":
      warn("渐变填充已简化为纯色", "gradient-simplified", "lossy");
      return pickMiddleGradientColor(fill);
    case "pattern":
      warn("图案填充已简化为纯色", "pattern-simplified", "lossy");
      return (
        normalizeColor(fill.value.foregroundColor) ?? normalizeColor(fill.value.backgroundColor)
      );
    case "image":
      warn("形状的图片填充未导出", "shape-image-fill-skipped", "skipped");
  }
}

export function resolveDashType(borderType?: string, dashArray?: string): DashType {
  const normalizedArray = dashArray?.replace(/\s+/g, "");
  if (normalizedArray && Object.hasOwn(DASH_ARRAY_MAP, normalizedArray)) {
    return DASH_ARRAY_MAP[normalizedArray];
  }
  const normalizedType = borderType?.trim().toLowerCase();
  if (normalizedType && Object.hasOwn(DASH_TYPE_MAP, normalizedType)) {
    return DASH_TYPE_MAP[normalizedType];
  }
  return "solid";
}

export function resolveArrowType(type?: string): ArrowType | undefined {
  if (!type) return undefined;
  const normalized = type.trim().toLowerCase();
  return ARROW_TYPE_MAP[normalized];
}

export function outline(item: TextElement): PptxGenJS.ShapeLineProps | undefined {
  const color = normalizeColor(item.borderColor);
  if (!color || color.transparency === 100 || !item.borderWidth) return undefined;
  const line: PptxGenJS.ShapeLineProps = {
    color: color.color,
    transparency: color.transparency,
    width: item.borderWidth,
    dashType: resolveDashType(item.borderType, item.borderStrokeDasharray),
  };
  if (item.type === "shape") {
    const begin = resolveArrowType(item.headEnd?.type);
    const end = resolveArrowType(item.tailEnd?.type);
    if (begin) line.beginArrowType = begin;
    if (end) line.endArrowType = end;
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
