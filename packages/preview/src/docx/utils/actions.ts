import type { PreviewSource } from "../../types.js";
import { docxBlob } from "./source.js";

function resolveDownloadName(source: PreviewSource, fileName?: string) {
  if (fileName) return fileName;
  if (source instanceof File && source.name) return source.name;
  if (typeof source === "string" && !/^(blob|data):/i.test(source)) {
    try {
      const name = new URL(source, document.baseURI).pathname.split("/").pop();
      if (name) return decodeURIComponent(name);
    } catch {
      // 文件名包含异常百分号编码时使用默认值。
    }
  }
  return "document.docx";
}

export function downloadDocx(buffer: ArrayBuffer, source: PreviewSource, fileName?: string) {
  const link = document.createElement("a");
  link.download = resolveDownloadName(source, fileName);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  try {
    const url = URL.createObjectURL(docxBlob(buffer));
    link.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  } catch {
    if (typeof source !== "string") return;
    const url = new URL(source, document.baseURI);
    if (!["https:", "http:"].includes(url.protocol)) return;
    link.href = url.href;
  }
  document.body.append(link);
  link.click();
  link.remove();
}

export async function printDocx(root: ShadowRoot) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText = "position:fixed;inset:0 auto auto -10000px;border:0;pointer-events:none";
  document.body.append(frame);
  const doc = frame.contentDocument;
  const target = frame.contentWindow;
  const content = root.querySelector(".docx-wrapper")?.cloneNode(true);
  if (!doc || !target || !(content instanceof HTMLElement)) {
    frame.remove();
    return;
  }

  for (const style of root.querySelectorAll("style")) doc.head.append(style.cloneNode(true));
  for (const mark of content.querySelectorAll("mark[data-docx-search]")) {
    mark.replaceWith(mark.textContent);
  }
  const printStyle = doc.createElement("style");
  printStyle.textContent = `
    @page { margin: 0; }
    body { margin: 0; }
    .docx-wrapper { display: block; padding: 0; background: transparent; }
    .docx-wrapper > section.docx { margin: 0; box-shadow: none; }
    .docx-wrapper > section.docx + section.docx { break-before: page; }
  `;
  doc.head.append(printStyle);
  doc.body.append(content);
  const cleanup = () => frame.remove();
  target.addEventListener("afterprint", cleanup, { once: true });
  try {
    await Promise.allSettled(Array.from(doc.images, (image) => image.decode()));
    await doc.fonts.ready;
    target.print();
    window.setTimeout(cleanup, 60_000);
  } catch {
    cleanup();
  }
}
