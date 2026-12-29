import { sanitizeHtml } from "./sanitize.js";

export interface RichTextPatch {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string | null;
  highlight?: string | null;
  fontSize?: number;
  fontFamily?: string | null;
  align?: string;
  lineHeight?: number | null;
  letterSpacing?: number | null;
}

function parseStyle(raw: string) {
  const map = new Map<string, string>();
  for (const part of raw.split(";")) {
    const idx = part.indexOf(":");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim().toLowerCase();
    const val = part.slice(idx + 1).trim();
    if (key && val) map.set(key, val);
  }
  return map;
}

function stringifyStyle(map: Map<string, string>) {
  return [...map.entries()].map(([k, v]) => `${k}: ${v}`).join("; ");
}

function updateTagStyle(openTag: string, mutate: (style: Map<string, string>) => void): string {
  const match = /\bstyle="([^"]*)"/i.exec(openTag);
  const style = parseStyle(match ? match[1] : "");
  mutate(style);
  const serialized = stringifyStyle(style);
  if (match) {
    if (!serialized) return openTag.replace(/\s*\bstyle="[^"]*"/i, "");
    return openTag.replace(/\bstyle="[^"]*"/i, `style="${serialized}"`);
  }
  if (!serialized) return openTag;
  return openTag.replace(/>$/, ` style="${serialized}">`);
}

function applyBlockPatch(style: Map<string, string>, patch: RichTextPatch) {
  if (patch.align !== undefined) {
    if (patch.align) style.set("text-align", patch.align);
    else style.delete("text-align");
  }
  if (patch.lineHeight !== undefined) {
    if (patch.lineHeight && Number.isFinite(patch.lineHeight) && patch.lineHeight > 0) {
      style.set("line-height", String(patch.lineHeight));
    } else {
      style.delete("line-height");
    }
  }
}

function safeCssValue(value: string) {
  return value.replace(/[;"<>]/g, "").trim();
}

function applyInlinePatch(style: Map<string, string>, patch: RichTextPatch) {
  if (patch.fontSize !== undefined && Number.isFinite(patch.fontSize) && patch.fontSize > 0) {
    style.set("font-size", `${patch.fontSize}px`);
  }
  if (patch.fontFamily !== undefined) {
    const face = patch.fontFamily ? safeCssValue(patch.fontFamily) : "";
    if (face) style.set("font-family", face);
    else style.delete("font-family");
  }
  if (patch.color !== undefined) {
    const color = patch.color ? safeCssValue(patch.color) : "";
    if (color) style.set("color", color);
    else style.delete("color");
  }
  if (patch.highlight !== undefined) {
    const bg = patch.highlight ? safeCssValue(patch.highlight) : "";
    if (bg) style.set("background-color", bg);
    else style.delete("background-color");
  }
  if (patch.letterSpacing !== undefined) {
    if (patch.letterSpacing !== null && Number.isFinite(patch.letterSpacing)) {
      style.set("letter-spacing", `${patch.letterSpacing}px`);
    } else {
      style.delete("letter-spacing");
    }
  }
  if (patch.bold !== undefined) {
    style.set("font-weight", patch.bold ? "bold" : "normal");
  }
  if (patch.italic !== undefined) {
    style.set("font-style", patch.italic ? "italic" : "normal");
  }
  if (patch.underline !== undefined || patch.strike !== undefined) {
    const current = (style.get("text-decoration") ?? "").split(/\s+/).filter(Boolean);
    const set = new Set(current.filter((item) => item !== "none"));
    if (patch.underline === true) set.add("underline");
    if (patch.underline === false) set.delete("underline");
    if (patch.strike === true) set.add("line-through");
    if (patch.strike === false) set.delete("line-through");
    if (set.size) style.set("text-decoration", [...set].join(" "));
    else style.delete("text-decoration");
  }
}

function hasInlinePatch(patch: RichTextPatch) {
  return (
    patch.bold !== undefined ||
    patch.italic !== undefined ||
    patch.underline !== undefined ||
    patch.strike !== undefined ||
    patch.color !== undefined ||
    patch.highlight !== undefined ||
    patch.fontSize !== undefined ||
    patch.fontFamily !== undefined ||
    patch.letterSpacing !== undefined
  );
}

function hasBlockPatch(patch: RichTextPatch) {
  return patch.align !== undefined || patch.lineHeight !== undefined;
}

/**
 * 在非编辑态对整个文本框 HTML 批量应用段落或行内格式。
 * 不依赖浏览器 DOM，可在 Node 单测与浏览器环境一致运行。
 */
export function patchRichTextHtml(html: string, patch: RichTextPatch): string {
  const hasDom = typeof document !== "undefined";
  const source = hasDom ? sanitizeHtml(html || "") : html || "";
  if (!source.trim()) return source;
  let next = source;
  if (hasBlockPatch(patch)) {
    next = next.replace(/<(p|div)\b[^>]*>/gi, (tag) =>
      updateTagStyle(tag, (style) => applyBlockPatch(style, patch)),
    );
  }
  if (hasInlinePatch(patch)) {
    // 清理会被 inline patch 覆盖的 span 行内属性，再由每个段落外层 span 统一注入。
    next = next.replace(/<span\b[^>]*>/gi, (tag) =>
      updateTagStyle(tag, (style) => {
        if (patch.fontSize !== undefined) style.delete("font-size");
        if (patch.fontFamily !== undefined) style.delete("font-family");
        if (patch.color !== undefined) style.delete("color");
        if (patch.highlight !== undefined) style.delete("background-color");
        if (patch.letterSpacing !== undefined) style.delete("letter-spacing");
        if (patch.bold !== undefined) style.delete("font-weight");
        if (patch.italic !== undefined) style.delete("font-style");
        if (patch.underline !== undefined || patch.strike !== undefined) {
          style.delete("text-decoration");
          style.delete("text-decoration-line");
        }
      }),
    );
    const wrapperStyle = new Map<string, string>();
    applyInlinePatch(wrapperStyle, patch);
    const styleAttr = stringifyStyle(wrapperStyle);
    if (styleAttr) {
      next = next.replace(
        /(<(?:p|div)\b[^>]*>)([\s\S]*?)(<\/(?:p|div)>)/gi,
        (_full, open: string, inner: string, close: string) =>
          `${open}<span style="${styleAttr}">${inner}</span>${close}`,
      );
    }
  }
  return hasDom ? sanitizeHtml(next) : next;
}
