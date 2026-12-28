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

const baseStyles = `
  :host { font: initial; text-align: initial; }
  .docx-wrapper { background: transparent; padding: 0; gap: 16px; }
  .docx-wrapper > section.docx {
    width: var(--docx-page-width, 210mm);
    margin: 0;
    background: white;
    color: #111;
    box-shadow: 0 1px 5px var(--border);
  }
  mark[data-docx-search] { background: #fef08a; color: inherit; }
  mark[data-docx-search][data-active="true"] { background: #fb923c; }
`;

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
  if (options.ignoreWidth) body.style.setProperty("--docx-page-width", "100cqw");
  const sheet = document.createElement("style");
  sheet.textContent = baseStyles;
  styles.append(sheet);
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
