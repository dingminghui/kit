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

function cleanText(html: string, wrap = true) {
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
    for (const name of Array.from(style)) {
      if (!textStyles.has(name)) style.removeProperty(name);
    }
    if (node.tagName === "P") {
      if (!style.marginTop) style.marginTop = "0";
      if (!style.marginBottom) style.marginBottom = "0";
    }
    if (!wrap && style.whiteSpace) style.whiteSpace = "pre";
    // 画布把一个文档点映射到一个 CSS 像素，富文本也使用相同的比例。
    const css = style.cssText.replace(/(\d)pt\b/gi, "$1px");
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
  return template;
}

export function sanitizeHtml(html: string, wrap = true) {
  if (typeof DOMParser === "undefined")
    return extractPlainText(html).replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  return cleanText(html, wrap).innerHTML;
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
