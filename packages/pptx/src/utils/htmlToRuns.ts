import type PptxGenJS from "pptxgenjs";
import { visitHtml } from "./export/html.js";
import { safeLink } from "./sanitize.js";
import { clamp } from "./source.js";

export function normalizeColor(input?: string) {
  const value = input?.trim().toUpperCase();
  if (!value) return;
  if (value === "TRANSPARENT") return { color: "000000", transparency: 100 };
  const hex = /^#?([A-F\d]{3,4}|[A-F\d]{6}|[A-F\d]{8})$/.exec(value)?.[1];
  if (hex) {
    const full = hex.length < 5 ? hex.replace(/./g, "$&$&") : hex;
    const alpha = parseInt(full.slice(6) || "FF", 16) / 255;
    return { color: full.slice(0, 6), transparency: Math.round(100 * (1 - alpha)) };
  }
  const rgb = /^RGBA?\(([^)]+)\)$/.exec(value);
  if (!rgb) return;
  const parts = rgb[1].trim().split(/[\s,/]+/);
  if (
    parts.length < 3 ||
    parts.length > 4 ||
    parts.some((part) => !/^[+-]?(?:\d*\.)?\d+%?$/.test(part))
  )
    return;
  const channel = (part: string, max: number) =>
    clamp(parseFloat(part) * (part.endsWith("%") ? max / 100 : 1), 0, max);
  const color = parts
    .slice(0, 3)
    .map((part) => Math.round(channel(part, 255)).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return { color, transparency: Math.round((1 - channel(parts[3] ?? "1", 1)) * 100) };
}

function applyStyle(
  opts: PptxGenJS.TextPropsOptions,
  tag: string,
  style: string,
  href?: string,
  align?: string,
) {
  const css = new Map<string, string>();
  for (const rule of style.split(";")) {
    const i = rule.indexOf(":");
    if (i > 0) css.set(rule.slice(0, i).trim().toLowerCase(), rule.slice(i + 1).trim());
  }
  const alignment = css.get("text-align") ?? align;
  if (
    alignment === "center" ||
    alignment === "left" ||
    alignment === "right" ||
    alignment === "justify"
  )
    opts.align = alignment;
  const weight = css.get("font-weight");
  if (tag === "b" || tag === "strong" || weight)
    opts.bold = !weight || weight === "bold" || Number(weight) >= 600;
  const italic = css.get("font-style");
  if (tag === "i" || tag === "em" || italic)
    opts.italic = !italic || italic === "italic" || italic === "oblique";
  const decoration = css.get("text-decoration-line") ?? css.get("text-decoration") ?? "";
  if (tag === "u" || decoration.includes("underline")) opts.underline = { style: "sng" };
  if (tag === "s" || tag === "strike" || decoration.includes("line-through")) opts.strike = true;
  if (tag === "sub" || css.get("vertical-align") === "sub") opts.subscript = true;
  if (tag === "sup" || css.get("vertical-align") === "super") opts.superscript = true;
  const size = css.get("font-size");
  if (size && /^\d*\.?\d+(px|pt)$/i.test(size)) opts.fontSize = parseFloat(size);
  const lineHeight = css.get("line-height");
  if (lineHeight) {
    if (/^\d*\.?\d+$/.test(lineHeight)) {
      const value = parseFloat(lineHeight);
      if (value > 0) opts.lineSpacingMultiple = value;
    } else if (/^\d*\.?\d+%$/.test(lineHeight)) {
      const value = parseFloat(lineHeight) / 100;
      if (value > 0) opts.lineSpacingMultiple = value;
    }
  }
  const face = css
    .get("font-family")
    ?.split(",")[0]
    .trim()
    .replace(/^['"]|['"]$/g, "");
  if (face && !/[<>&"]/.test(face)) opts.fontFace = face;
  const color = normalizeColor(css.get("color"));
  if (color) Object.assign(opts, color);
  const highlight = normalizeColor(css.get("background-color") ?? css.get("background"));
  if (highlight && highlight.transparency < 100) opts.highlight = highlight.color;
  const url = tag === "a" && safeLink(href);
  if (url) opts.hyperlink = { url };
}

const blocks = new Set(["p", "div", "li"]);
interface Frame {
  tag: string;
  options: PptxGenJS.TextPropsOptions;
  ordered?: boolean;
  start: number;
}

export function htmlToRuns(html: string): PptxGenJS.TextProps[] {
  const runs: PptxGenJS.TextProps[] = [];
  const stack: Frame[] = [{ tag: "", options: {}, start: 0 }];
  function lineBreak(empty = false) {
    const last = runs.at(-1);
    if (last?.options && !last.options.breakLine) last.options.breakLine = true;
    else if (empty) runs.push({ text: "", options: { breakLine: true } });
  }
  visitHtml(html, {
    open(tag, style, href, align) {
      if (tag === "br") return lineBreak(true);
      if (blocks.has(tag)) lineBreak();
      const parent = stack.at(-1)!;
      const options = { ...parent.options };
      applyStyle(options, tag, style, href, align);
      let ordered = parent.ordered;
      if (tag === "ol" || tag === "ul") ordered = tag === "ol";
      if (tag === "li") options.bullet = ordered ? { type: "number" } : true;
      stack.push({ tag, options, ordered, start: runs.length });
    },
    text(text) {
      const options = { ...stack.at(-1)!.options };
      const last = runs.at(-1);
      if (!text.trim() && (!last || last.options?.breakLine || /[\r\n]/.test(text))) return;
      // pptxgenjs 会将带有 bullet 的每个片段视为新段落。
      if (last && !last.options?.breakLine) delete options.bullet;
      runs.push({ text, options });
    },
    close(tag) {
      const frame = stack.at(-1)!;
      if (frame.tag !== tag) return;
      if (blocks.has(tag)) lineBreak(tag === "p" && frame.start === runs.length);
      stack.pop();
    },
  });
  return runs;
}
