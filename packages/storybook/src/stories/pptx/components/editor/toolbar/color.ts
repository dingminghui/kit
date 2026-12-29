export function toHexColor(color: string | null | undefined, fallback = "#000000") {
  if (!color) return fallback;
  const trimmed = color.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-f]{8}$/i.test(trimmed)) return trimmed.slice(0, 7).toLowerCase();
  if (typeof document === "undefined") return fallback;
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return fallback;
  ctx.fillStyle = fallback;
  ctx.fillStyle = trimmed;
  return ctx.fillStyle.startsWith("#") ? ctx.fillStyle.slice(0, 7) : fallback;
}

export function extractHexAlpha(color: string | undefined) {
  if (!color || !/^#[0-9a-f]{8}$/i.test(color.trim())) return 1;
  return parseInt(color.trim().slice(7), 16) / 255;
}

export function applyHexAlpha(hex: string, alpha: number) {
  const base = toHexColor(hex);
  const clamped = Math.max(0, Math.min(1, alpha));
  if (clamped >= 1) return base;
  const byte = Math.round(clamped * 255)
    .toString(16)
    .padStart(2, "0");
  return base + byte;
}
