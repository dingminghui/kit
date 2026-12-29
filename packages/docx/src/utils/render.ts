import { renderAsync } from "docx-preview";
import type { DocxRenderOptions } from "../types.js";

export function getRenderOptions({
  breakPages = true,
  ignoreWidth = false,
  ignoreHeight = false,
  ignoreFonts = false,
  renderHeaders = true,
  renderFooters = true,
  renderFootnotes = true,
  renderEndnotes = true,
  renderChanges = false,
  useBase64URL = false,
}: DocxRenderOptions) {
  return {
    breakPages,
    ignoreWidth,
    ignoreHeight,
    ignoreFonts,
    renderHeaders,
    renderFooters,
    renderFootnotes,
    renderEndnotes,
    renderChanges,
    useBase64URL,
  };
}

interface WordStyle {
  cssName?: string;
  name?: string;
  target?: string;
  paragraphProps?: { outlineLevel?: number };
}

export function headingLevel(name: string) {
  const match = /^(?:heading|标题)[ _-]*([1-6])$/i.exec(name);
  return match ? Number(match[1]) : undefined;
}

function headingClasses(styles: WordStyle[]) {
  const levels = new Map<string, number>();
  for (const style of styles) {
    if (!style.cssName || style.target !== "p") continue;
    const outline = style.paragraphProps?.outlineLevel;
    const level = outline === undefined ? headingLevel(style.name ?? "") : outline + 1;
    if (!level || level > 6) continue;
    levels.set(style.cssName, level);
  }
  return levels;
}

export async function renderDocx(
  buffer: ArrayBuffer,
  body: HTMLElement,
  styles: HTMLElement,
  options: DocxRenderOptions,
) {
  const documentModel: { stylesPart?: { styles: WordStyle[] } } = await renderAsync(
    buffer,
    body,
    styles,
    {
      ...options,
      // 不执行文档内嵌的 HTML。
      renderAltChunks: false,
    },
  );
  // 清除引擎默认的灰色衬底和页间阴影，保留文档自身的布局和主题规则。
  const wrapper = body.querySelector<HTMLElement>(".docx-wrapper");
  if (wrapper) Object.assign(wrapper.style, { background: "none", padding: "0" });
  for (const link of body.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    const href = link.getAttribute("href");
    if (href?.startsWith("#")) continue;
    if (!href || !["https:", "http:", "mailto:"].includes(link.protocol)) {
      link.removeAttribute("href");
      continue;
    }
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  const pages = Array.from(body.querySelectorAll<HTMLElement>(".docx-wrapper > section.docx"));
  if (!pages.length) throw new Error("文档中未找到可预览的页面");
  for (const page of pages) {
    page.style.margin = "0";
    page.style.boxShadow = "none";
    if (!page.style.background && !page.style.backgroundColor) page.style.background = "none";
    if (options.ignoreWidth) page.style.width = "100cqw";
  }
  return { pages, headings: headingClasses(documentModel.stylesPart?.styles ?? []) };
}

export function releaseDocxResources(body: HTMLElement, styles: HTMLElement) {
  for (const image of body.querySelectorAll<HTMLImageElement>('img[src^="blob:"]')) {
    URL.revokeObjectURL(image.src);
  }
  for (const match of styles.textContent.matchAll(/url\(["']?(blob:[^"')]+)["']?\)/g)) {
    URL.revokeObjectURL(match[1]);
  }
}
