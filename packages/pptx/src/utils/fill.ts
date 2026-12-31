import type { Fill, PatternFill } from "pptxtojson";
import type { CSSProperties } from "react";
import { clamp } from "./source.js";

function isSafeImageUrl(url?: string) {
  if (!url) return false;
  if (url.startsWith("blob:") || url.startsWith("data:image/")) return true;
  if (url.startsWith("https://") || url.startsWith("http://")) return true;
  return url.startsWith("/") && !url.startsWith("//");
}

export function imageSource(blob?: string, base64?: string) {
  if (isSafeImageUrl(blob)) return blob;
  if (isSafeImageUrl(base64)) return base64;
}

function patternTile({ type, foregroundColor, backgroundColor }: PatternFill["value"]) {
  const lines: Record<string, string> = {
    divot: "M1 1l1 1 1-1 M5 6l1-1 1 1",
    wave: "M-4 2Q-2 0 0 2T4 2T8 2T12 2 M-4 6Q-2 4 0 6T4 6T8 6T12 6",
    horz: "M0 2H8 M0 6H8",
    vert: "M2 0V8 M6 0V8",
    cross: "M4 0V8 M0 4H8",
    diagCross: "M0 0L8 8 M0 8L8 0",
    upDiag: "M0 8L8 0",
    dnDiag: "M0 0L8 8",
  };
  return {
    type: "pattern" as const,
    foregroundColor,
    backgroundColor,
    path: lines[type] || "M1 1h1 M5 5h1",
  };
}

export function svgFill(fill?: Fill | null) {
  if (!fill) return { type: "color" as const, color: "none" };
  if (fill.type === "color") return { type: "color" as const, color: fill.value || "none" };
  if (fill.type === "pattern") return patternTile(fill.value);
  if (fill.type === "image") {
    return {
      type: "image" as const,
      href: imageSource(fill.value.blob, fill.value.base64),
      opacity: fill.value.opacity ?? 1,
    };
  }

  const { colors, path, rot } = fill.value;
  const stops = colors
    .map(({ pos, color }, index) => {
      const value = parseFloat(pos);
      const fallback = (index * 100) / Math.max(1, colors.length - 1);
      return { offset: Number.isFinite(value) ? clamp(value, 0, 100) : fallback, color };
    })
    .sort((a, b) => a.offset - b.offset);
  if (path !== "line") return { type: "radial" as const, stops };
  const angle = ((rot || 0) * Math.PI) / 180;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  // 把单位矩形的角点投影到渐变轴，令斜向渐变覆盖整个矩形。
  const radius = (Math.abs(dx) + Math.abs(dy)) / 2;
  return {
    type: "linear" as const,
    stops,
    degrees: (rot || 0) + 90,
    x1: 0.5 - radius * dx,
    y1: 0.5 - radius * dy,
    x2: 0.5 + radius * dx,
    y2: 0.5 + radius * dy,
  };
}

export function fillStyle(fill?: Fill | null): CSSProperties {
  const paint = svgFill(fill);
  if (paint.type === "color") return paint.color === "none" ? {} : { backgroundColor: paint.color };
  if (paint.type === "image") {
    if (!paint.href) return {};
    return {
      backgroundImage: `url(${JSON.stringify(paint.href)})`,
      backgroundSize: "100% 100%",
      opacity: paint.opacity,
    };
  }
  if (paint.type === "pattern") {
    const color = (value: string) => (/^#[\da-f]{3,8}$/i.test(value) ? value : "transparent");
    const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="${color(paint.backgroundColor)}"/><path d="${paint.path}" fill="none" stroke="${color(paint.foregroundColor)}"/></svg>`;
    return { backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(tile)}")` };
  }
  const stops = paint.stops.map(({ color, offset }) => `${color} ${offset}%`).join(",");
  if (paint.type === "radial") return { backgroundImage: `radial-gradient(ellipse, ${stops})` };
  return { backgroundImage: `linear-gradient(${paint.degrees}deg, ${stops})` };
}
