import type { Shape } from "pptxtojson";
import { clamp } from "./source.js";

type RoundRect = Pick<Shape, "shapType" | "width" | "height" | "path" | "pathViewBox">;

const defaultRatio = 16667 / 100000;
const arc = /A\s*([+-]?\d*\.?\d+(?:e[+-]?\d+)?)[\s,]+([+-]?\d*\.?\d+(?:e[+-]?\d+)?)/i;

export function readRoundRectRadius({
  shapType,
  path,
  pathViewBox: box,
  width,
  height,
}: RoundRect) {
  if (shapType !== "roundRect" || !path || !(width > 0 && height > 0)) return;
  const match = arc.exec(path);
  if (!match) {
    // pptxtojson 把零半径的四段圆弧还原成直线。
    if (/^\s*M[\d\s.,e+-]+(?:L[\d\s.,e+-]+){8}Z\s*$/i.test(path)) return 0;
    return;
  }
  const rx = Number(match[1]);
  const ry = Number(match[2]);
  if (rx === 0 && ry === 0) return 0;
  if (!Number.isFinite(rx) || !Number.isFinite(ry) || rx <= 0 || ry <= 0) return;
  const sx = box && box.width > 0 ? width / box.width : 1;
  const sy = box && box.height > 0 ? height / box.height : 1;
  return Math.min(rx * sx, ry * sy, Math.min(width, height) / 2);
}

export function getRoundRectRadiusRatio(shape: RoundRect) {
  const radius = readRoundRectRadius(shape);
  if (radius === undefined) return defaultRatio;
  return radius / Math.min(shape.width, shape.height);
}

export function buildRoundRectPath(width: number, height: number, ratio = defaultRatio) {
  const w = Number.isFinite(width) ? Math.max(0, width) : 0;
  const h = Number.isFinite(height) ? Math.max(0, height) : 0;
  const r = Math.min(w, h) * clamp(Number.isFinite(ratio) ? ratio : defaultRatio, 0, 0.5);
  const corner = `A ${r} ${r} 0 0 1`;
  return {
    path: [
      `M ${r} 0 H ${w - r} ${corner} ${w} ${r}`,
      `V ${h - r} ${corner} ${w - r} ${h}`,
      `H ${r} ${corner} 0 ${h - r}`,
      `V ${r} ${corner} ${r} 0 Z`,
    ].join(" "),
    pathViewBox: { x: 0, y: 0, width: w, height: h },
  };
}
