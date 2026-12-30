import type PptxGenJS from "pptxgenjs";
import type { ExportFontPair } from "./export/fonts.js";
import { hasCjkChar, resolveExportFonts } from "./export/fonts.js";
import { visitHtml } from "./export/html.js";
import type { Warn } from "./export/styles.js";
import { safeLink } from "./sanitize.js";
import { clamp } from "./source.js";

const UNITLESS_PATTERN = /^\d*\.?\d+$/;
const LENGTH_PT_PATTERN = /^([+-]?\d*\.?\d+)(px|pt)$/i;
const GRADIENT_COLOR_PATTERN = /#(?:[a-f\d]{8}|[a-f\d]{6}|[a-f\d]{4}|[a-f\d]{3})\b|rgba?\([^)]+\)/i;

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

function parseLengthPt(value?: string): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (trimmed === "0") return 0;
  const match = LENGTH_PT_PATTERN.exec(trimmed);
  if (!match) return undefined;
  const parsed = parseFloat(match[1]);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseMarginShorthand(value?: string) {
  if (!value) return {};
  const tokens = value.trim().split(/\s+/);
  if (tokens.length === 1) {
    return { top: tokens[0], bottom: tokens[0], left: tokens[0] };
  }
  if (tokens.length === 2) {
    return { top: tokens[0], bottom: tokens[0], left: tokens[1] };
  }
  if (tokens.length === 3) {
    return { top: tokens[0], bottom: tokens[2], left: tokens[1] };
  }
  if (tokens.length >= 4) {
    return { top: tokens[0], bottom: tokens[2], left: tokens[3] };
  }
  return {};
}

function applyLineHeight(opts: PptxGenJS.TextPropsOptions, raw?: string, cssValue?: string) {
  if (raw && UNITLESS_PATTERN.test(raw.trim())) {
    const multiple = parseFloat(raw);
    if (multiple > 0) {
      opts.lineSpacingMultiple = multiple;
      delete opts.lineSpacing;
      return;
    }
  }
  const lineHeight = cssValue?.trim();
  if (!lineHeight) return;
  if (UNITLESS_PATTERN.test(lineHeight)) {
    const value = parseFloat(lineHeight);
    if (value > 0) {
      opts.lineSpacingMultiple = value;
      delete opts.lineSpacing;
    }
    return;
  }
  if (/^\d*\.?\d+%$/.test(lineHeight)) {
    const value = parseFloat(lineHeight) / 100;
    if (value > 0) {
      opts.lineSpacingMultiple = value;
      delete opts.lineSpacing;
    }
    return;
  }
  const pt = parseLengthPt(lineHeight);
  if (pt !== undefined && pt > 0) {
    opts.lineSpacing = pt;
    delete opts.lineSpacingMultiple;
  }
}

function applyBulletIndent(
  opts: PptxGenJS.TextPropsOptions,
  indentPt: number,
  ordered: boolean | undefined,
) {
  if (typeof opts.bullet === "object") {
    opts.bullet = { ...opts.bullet, indent: indentPt };
    return;
  }
  opts.bullet = { type: ordered ? "number" : "bullet", indent: indentPt };
}

function applyParagraphSpacingAndIndent(
  opts: PptxGenJS.TextPropsOptions,
  css: Map<string, string>,
  inListItem: boolean,
  ordered: boolean | undefined,
) {
  const shorthand = parseMarginShorthand(css.get("margin"));
  const top = parseLengthPt(css.get("margin-top") ?? shorthand.top);
  if (top !== undefined && top > 0) opts.paraSpaceBefore = top;
  const bottom = parseLengthPt(css.get("margin-bottom") ?? shorthand.bottom);
  if (bottom !== undefined && bottom > 0) opts.paraSpaceAfter = bottom;
  const marginLeft = parseLengthPt(css.get("margin-left") ?? shorthand.left);
  const textIndent = parseLengthPt(css.get("text-indent"));
  const indentPt = Math.max(marginLeft ?? 0, textIndent ?? 0);
  if (indentPt > 0) {
    if (inListItem && opts.bullet) {
      applyBulletIndent(opts, indentPt, ordered);
    } else if (!inListItem) {
      opts.indentLevel = clamp(Math.round(indentPt / 24), 1, 8);
    }
  }
}

function applyStyle(
  opts: PptxGenJS.TextPropsOptions,
  tag: string,
  style: string,
  href: string | undefined,
  align: string | undefined,
  rawLineHeight: string | undefined,
  inListItem: boolean,
  ordered: boolean | undefined,
  warn?: Warn,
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
  applyLineHeight(opts, rawLineHeight, css.get("line-height"));
  const letterSpacing = css.get("letter-spacing");
  if (letterSpacing) {
    if (letterSpacing.toLowerCase() === "normal") {
      delete opts.charSpacing;
    } else {
      const spacingPt = parseLengthPt(letterSpacing);
      if (spacingPt !== undefined && spacingPt !== 0) opts.charSpacing = spacingPt;
      else if (spacingPt === 0) delete opts.charSpacing;
    }
  }
  if (blocks.has(tag)) {
    applyParagraphSpacingAndIndent(opts, css, inListItem, ordered);
  }
  const rawFontFamily = css.get("font-family");
  const exportFonts = rawFontFamily ? resolveExportFonts(rawFontFamily) : null;
  if (exportFonts) opts.fontFace = exportFonts.latin;
  const clip = (css.get("background-clip") ?? css.get("-webkit-background-clip") ?? "").trim();
  const bgImage = css.get("background-image") ?? "";
  if (clip === "text" && /gradient\(/i.test(bgImage)) {
    const firstColor = GRADIENT_COLOR_PATTERN.exec(bgImage)?.[0];
    const parsed = normalizeColor(firstColor);
    if (parsed) Object.assign(opts, parsed);
    warn?.("渐变文字已简化为纯色", "text-gradient-simplified", "lossy");
  } else {
    const color = normalizeColor(css.get("color"));
    if (color) Object.assign(opts, color);
  }
  const highlight = normalizeColor(css.get("background-color") ?? css.get("background"));
  if (highlight && highlight.transparency < 100) opts.highlight = highlight.color;
  const url = tag === "a" && safeLink(href);
  if (url) opts.hyperlink = { url };
  return exportFonts ?? undefined;
}

const blocks = new Set(["p", "div", "li"]);
interface Frame {
  tag: string;
  options: PptxGenJS.TextPropsOptions;
  exportFonts?: ExportFontPair;
  ordered?: boolean;
  listDepth: number;
  inListItem: boolean;
  start: number;
}

export function htmlToRuns(html: string, warn?: Warn): PptxGenJS.TextProps[] {
  const runs: PptxGenJS.TextProps[] = [];
  const stack: Frame[] = [{ tag: "", options: {}, listDepth: 0, inListItem: false, start: 0 }];
  function lineBreak(empty = false) {
    const last = runs.at(-1);
    if (last?.options && !last.options.breakLine) last.options.breakLine = true;
    else if (empty) runs.push({ text: "", options: { breakLine: true } });
  }
  visitHtml(html, {
    open(tag, style, href, align, rawLineHeight) {
      if (tag === "br") return lineBreak(true);
      if (blocks.has(tag)) lineBreak();
      const parent = stack.at(-1)!;
      const options = { ...parent.options };
      let ordered = parent.ordered;
      let listDepth = parent.listDepth;
      let inListItem = parent.inListItem;
      if (tag === "ol" || tag === "ul") {
        ordered = tag === "ol";
        listDepth = parent.listDepth + 1;
        inListItem = false;
        delete options.bullet;
        delete options.indentLevel;
      }
      if (tag === "li") {
        inListItem = true;
        options.bullet = ordered ? { type: "number" } : true;
        if (listDepth > 1) {
          options.indentLevel = clamp(listDepth - 1, 1, 8);
        }
      }
      const nextExportFonts =
        applyStyle(options, tag, style, href, align, rawLineHeight, inListItem, ordered, warn) ??
        parent.exportFonts;
      stack.push({
        tag,
        options,
        exportFonts: nextExportFonts,
        ordered,
        listDepth,
        inListItem,
        start: runs.length,
      });
    },
    text(text) {
      const frame = stack.at(-1)!;
      const options = { ...frame.options };
      if (frame.exportFonts) {
        options.fontFace = hasCjkChar(text) ? frame.exportFonts.ea : frame.exportFonts.latin;
      }
      const last = runs.at(-1);
      if (!text.trim() && (!last || last.options?.breakLine || /[\r\n]/.test(text))) return;
      // pptxgenjs 会将带有 bullet 的每个片段视为新段落。
      if (last && !last.options?.breakLine) delete options.bullet;
      runs.push({ text, options });
    },
    close(tag) {
      const frame = stack.at(-1)!;
      if (frame.tag !== tag) return;
      if (blocks.has(tag)) {
        const isEmptyStandaloneParagraph =
          tag === "p" && !frame.inListItem && frame.start === runs.length;
        lineBreak(isEmptyStandaloneParagraph);
      }
      stack.pop();
    },
  });
  return runs;
}
