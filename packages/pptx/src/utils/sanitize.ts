import DOMPurify from "dompurify";
import type { PptxSlideData, PptxElement as SlideElement } from "../types.js";

export function safeLink(link?: string) {
  if (!link) return;
  try {
    const url = new URL(link);
    if (["http:", "https:", "mailto:"].includes(url.protocol)) return url.href;
  } catch {
    return;
  }
}

const allowedTags = [
  "mark",
  "p",
  "div",
  "br",
  "span",
  "a",
  "b",
  "i",
  "u",
  "s",
  "strong",
  "em",
  "sub",
  "sup",
  "ul",
  "ol",
  "li",
];
const allowedAttrs = ["style", "href", "start", "value", "data-pptx-level"];
const textStyles = new Set([
  "color",
  "background-color",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "text-align",
  "text-decoration",
  "text-decoration-line",
  "text-shadow",
  "text-indent",
  "letter-spacing",
  "line-height",
  "vertical-align",
  "white-space",
  "tab-size",
  "direction",
  "margin",
  "margin-top",
  "margin-bottom",
  "margin-left",
  "margin-right",
  "padding-left",
  "list-style-type",
  "overflow-wrap",
  "word-break",
]);

export const PPTX_SINGLE_LINE_HEIGHT = 1.2;
export const TEXT_RENDER_SCALE = 2;

export interface SanitizeHtmlOptions {
  adjustLineHeight?: boolean;
  lineSpaceScale?: number;
  lengthScale?: number;
  forRender?: boolean;
}

const safeGradientPattern = /^(?:repeating-)?(?:linear|radial)-gradient\([^;{}<>]+\)$/i;

export function isSafeCssGradient(value: string) {
  const trimmed = value.trim();
  if (!safeGradientPattern.test(trimmed)) return false;
  return !/\b(?:url|expression|var)\s*\(/i.test(trimmed);
}

function formatCssNumber(value: number) {
  return String(Number(value.toFixed(3)));
}

export function resolveLineHeight(value: string, adjustLineHeight: boolean, lineSpaceScale = 1) {
  const scale = lineSpaceScale > 0 && lineSpaceScale < 1 ? lineSpaceScale : 1;
  if (!value && scale < 1) return formatCssNumber(PPTX_SINGLE_LINE_HEIGHT * scale);
  const match = /^(\d*\.?\d+)([a-z]+|%)?$/i.exec(value.trim());
  if (!match) return value;
  const [, raw, unit = ""] = match;
  // PowerPoint 的百分比单倍行距按字体自然行高计算，与 CSS 的 1em 不同。
  const factor = adjustLineHeight && !unit ? PPTX_SINGLE_LINE_HEIGHT * scale : scale;
  if (factor === 1) return value;
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return value;
  return `${formatCssNumber(parsed * factor)}${unit}`;
}

export function adjustUnitlessLineHeight(value: string) {
  return resolveLineHeight(value, true);
}

export function normalizeCssLengths(css: string, scale: number) {
  // 画布把一个文档点映射到一个 CSS 像素，富文本也使用相同的比例；
  // 只读文本层在启用高倍率逻辑画布时按比例放大 px 长度，再由外层等比缩放以绕过浏览器最小字号限制。
  const normalized = css.replace(/(\d)pt\b/gi, "$1px");
  if (scale === 1) return normalized;
  return normalized.replace(/(-?\d*\.?\d+)px\b/gi, (_, raw: string) => {
    const parsed = Number.parseFloat(raw);
    if (!Number.isFinite(parsed)) return `${raw}px`;
    return `${formatCssNumber(parsed * scale)}px`;
  });
}

function findTextStyleSpan(textNode: Text, prop: "fontSize" | "color") {
  let parent = textNode.parentElement;
  while (parent) {
    if (parent.tagName === "SPAN" && parent.style[prop]) return parent;
    if (parent.tagName === "LI") break;
    parent = parent.parentElement;
  }
  return null;
}

function readUniformListItemStyle(doc: Document, li: HTMLLIElement, prop: "fontSize" | "color") {
  const walker = doc.createTreeWalker(li, NodeFilter.SHOW_TEXT);
  let matchedValue = "";
  let hasText = false;
  let current = walker.nextNode();
  while (current) {
    const textNode = current as Text;
    if (textNode.textContent?.trim()) {
      if (textNode.parentElement?.closest("li") === li) {
        hasText = true;
        const value = findTextStyleSpan(textNode, prop)?.style[prop] ?? "";
        if (!value) return "";
        if (!matchedValue) matchedValue = value;
        else if (matchedValue !== value) return "";
      }
    }
    current = walker.nextNode();
  }
  return hasText ? matchedValue : "";
}

function promoteListTextStyle(doc: Document, root: DocumentFragment) {
  for (const list of root.querySelectorAll<HTMLElement>("ul, ol")) {
    const items = Array.from(list.children).filter(
      (child): child is HTMLLIElement => child.tagName === "LI",
    );
    if (!items.length) continue;

    for (const prop of ["fontSize", "color"] as const) {
      if (list.style[prop]) continue;
      let shared = "";
      for (const item of items) {
        const value = readUniformListItemStyle(doc, item, prop);
        if (!value) {
          shared = "";
          break;
        }
        if (!shared) shared = value;
        else if (shared !== value) {
          shared = "";
          break;
        }
      }
      if (shared) list.style[prop] = shared;
    }
  }
}

const blockEdgeTags = new Set(["P", "DIV", "UL", "OL"]);

function trimEdgeParagraphMargins(root: DocumentFragment) {
  // PowerPoint 中文本框首段的段前距与末段的段后距默认不生效。
  const first = root.firstElementChild as HTMLElement | null;
  if (first && blockEdgeTags.has(first.tagName)) first.style.marginTop = "0";
  const last = root.lastElementChild as HTMLElement | null;
  if (last && blockEdgeTags.has(last.tagName)) last.style.marginBottom = "0";
}

function syncParagraphStrutFontSize(root: DocumentFragment) {
  // pptxtojson 把 line-height 写在 <p> 上而把 font-size 写在内部 <span> 上；
  // 若 <p> 沿用画布默认的 12px，CSS strut 的超大 half-leading 会把整行撑高并导致大标题底部裁切。
  for (const p of root.querySelectorAll<HTMLParagraphElement>("p")) {
    if (p.style.fontSize || !p.style.lineHeight) continue;
    let maxPx = 0;
    for (const span of p.querySelectorAll<HTMLElement>("span")) {
      const match = /^(\d*\.?\d+)px$/i.exec(span.style.fontSize.trim());
      if (!match) continue;
      const size = Number.parseFloat(match[1]);
      if (Number.isFinite(size) && size > maxPx) maxPx = size;
    }
    if (maxPx > 0) p.style.fontSize = `${formatCssNumber(maxPx)}px`;
  }
}

function cleanText(html: string, wrap = true, options?: SanitizeHtmlOptions) {
  const adjustLineHeight = options?.adjustLineHeight ?? false;
  const lengthScale = options?.lengthScale ?? 1;
  const forRender = options?.forRender ?? false;
  const purified = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: allowedTags,
    ALLOWED_ATTR: allowedAttrs,
    ALLOW_DATA_ATTR: false,
  });
  const doc = new DOMParser().parseFromString("<template></template>", "text/html");
  const template = doc.querySelector("template")!;
  template.innerHTML = purified;
  for (const node of template.content.querySelectorAll("*")) {
    const style = (node as HTMLElement).style;
    const rawGradient = style.backgroundImage;
    const rawClip = (
      style.backgroundClip || style.getPropertyValue("-webkit-background-clip")
    ).trim();
    const keepTextGradient = rawClip === "text" && isSafeCssGradient(rawGradient);

    for (const name of Array.from(style)) {
      if (!textStyles.has(name)) style.removeProperty(name);
    }
    if (node.tagName === "P") {
      if (!style.marginTop) style.marginTop = "0";
      if (!style.marginBottom) style.marginBottom = "0";
    }
    const lineSpaceScale = node.tagName === "P" ? options?.lineSpaceScale : undefined;
    if ((adjustLineHeight && style.lineHeight) || lineSpaceScale !== undefined) {
      style.lineHeight = resolveLineHeight(style.lineHeight, adjustLineHeight, lineSpaceScale);
    }
    // 导入时禁用换行的段落自带 pre，重新开启换行时会覆盖外层文本框的设置。
    if (forRender && wrap && style.whiteSpace === "pre") style.whiteSpace = "pre-wrap";
    if (!wrap && style.whiteSpace) style.whiteSpace = "pre";
    let css = normalizeCssLengths(style.cssText, lengthScale);
    if (keepTextGradient) {
      // 仅保留经过校验的渐变文字样式，避免 color: transparent 单独残留导致文字隐身。
      const gradientCss = `background-image: ${rawGradient}; background-clip: text; -webkit-background-clip: text; -webkit-text-fill-color: transparent;`;
      css = css ? `${css} ${gradientCss}` : gradientCss;
    }
    if (forRender && node.tagName === "P" && !node.querySelector("br") && !node.textContent) {
      // 不插入 <br> 以避免改变搜索索引的换行偏移，改用 CSS 撑起空段落行高。
      const emptyCss = "min-height: 1em; min-block-size: 1lh;";
      css = css ? `${css} ${emptyCss}` : emptyCss;
    }
    if (css) node.setAttribute("style", css);
    else node.removeAttribute("style");
    if (node.tagName === "A") {
      const link = safeLink(node.getAttribute("href") ?? "");
      if (link) {
        node.setAttribute("href", link);
        node.setAttribute("target", "_blank");
        node.setAttribute("rel", "noopener noreferrer");
      } else {
        node.removeAttribute("href");
      }
    }
  }
  if (forRender) {
    trimEdgeParagraphMargins(template.content);
    syncParagraphStrutFontSize(template.content);
    promoteListTextStyle(doc, template.content);
  }
  return template;
}

export function detectNoWrapAlign(html: string): "center" | "flex-end" | undefined {
  if (!html) return undefined;
  const aligns = new Set<string>();
  const blockPattern = /<(?:p|div)\b[^>]*>/gi;
  for (const match of html.matchAll(blockPattern)) {
    const tag = match[0];
    const styleAlign = /text-align\s*:\s*([a-z-]+)/i.exec(tag)?.[1]?.toLowerCase();
    const attrAlign = /\balign\s*=\s*["']?([a-z-]+)["']?/i.exec(tag)?.[1]?.toLowerCase();
    const value = styleAlign ?? attrAlign;
    if (value) aligns.add(value);
  }
  if (aligns.size !== 1) return undefined;
  const [only] = aligns;
  if (only === "center") return "center";
  if (only === "right" || only === "end") return "flex-end";
  return undefined;
}

export function sanitizeHtml(html: string, wrap = true, options?: SanitizeHtmlOptions) {
  if (typeof DOMParser === "undefined")
    return extractPlainText(html).replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  return cleanText(html, wrap, options).innerHTML;
}

export function extractPlainText(html: string) {
  if (!html) return "";
  if (typeof DOMParser === "undefined") {
    return html
      .replace(/<(script|style|iframe|object)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
      .replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi, "\n")
      .replace(/<[^>]*>/g, "")
      .replaceAll("&nbsp;", " ")
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&amp;", "&")
      .trim();
  }
  return readTextBlock(cleanText(html).content).text;
}

// 索引与渲染后的高亮共用换行规则，保留跨样式片段的字符偏移。
export function readTextBlock(root: Node) {
  let raw = "";
  const nodes: { node: Text; offset: number }[] = [];
  function visit(parent: Node) {
    for (const child of parent.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        nodes.push({ node: child as Text, offset: raw.length });
        raw += child.textContent;
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        visit(child);
        if (["P", "DIV", "BR", "LI"].includes(child.nodeName)) raw += "\n";
      }
    }
  }
  visit(root);
  return { text: raw.trim(), leading: raw.length - raw.trimStart().length, nodes };
}

function elementsText(elements: SlideElement[]) {
  return [...elements]
    .sort((a, b) => a.order - b.order)
    .map(elementText)
    .filter(Boolean)
    .join("\n");
}

function elementText(element: SlideElement): string {
  switch (element.type) {
    case "text":
    case "shape":
      return extractPlainText(element.content);
    case "table":
      return element.data
        .flatMap((row) =>
          row
            .filter((cell) => !cell.hMerge && !cell.vMerge)
            .map((cell) => extractPlainText(cell.text)),
        )
        .filter(Boolean)
        .join("\n");
    case "diagram":
      return element.elements.length ? elementsText(element.elements) : element.textList.join("\n");
    case "group":
      return elementsText(element.elements);
    case "math":
      return element.text || element.latex;
    default:
      return "";
  }
}

export function extractSlideText(slide: PptxSlideData) {
  return elementsText([...slide.layoutElements, ...slide.elements]);
}
