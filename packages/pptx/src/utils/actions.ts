import type { PptxPresentation, PreviewSource } from "../types.js";
import { exportPptx } from "./exportPptx.js";
import type { AssetRegistry } from "./normalize.js";
import { normalizePresentation } from "./normalize.js";
import { pptxBlob } from "./source.js";

export function resolveDownloadName(source?: PreviewSource, fileName?: string) {
  if (fileName) return fileName;
  if (typeof File !== "undefined" && source instanceof File && source.name) return source.name;
  if (typeof source === "string" && !/^(blob|data):/i.test(source)) {
    try {
      const name = new URL(source, document.baseURI).pathname.split("/").pop();
      if (name) return decodeURIComponent(name);
    } catch {
      // 文件名包含异常百分号编码时使用默认值。
    }
  }
  return "presentation.pptx";
}

export function downloadPptx(buffer: ArrayBuffer, source?: PreviewSource, fileName?: string) {
  downloadBlob(pptxBlob(buffer), resolveDownloadName(source, fileName), source);
}

export async function exportAndDownloadPptx(
  presentation: PptxPresentation,
  assets: AssetRegistry,
  source?: PreviewSource,
  fileName?: string,
) {
  const { blob } = await exportPptx(normalizePresentation(presentation), assets);
  const name = resolveDownloadName(source, fileName);
  const outputName = /\.pptx$/i.test(name) ? name : `${name}.pptx`;
  downloadBlob(blob, outputName);
}

export function downloadBlob(blob: Blob, name: string, source?: PreviewSource) {
  if (typeof document === "undefined") throw new Error("下载演示文稿需要浏览器环境");
  const link = document.createElement("a");
  link.download = name;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  try {
    const url = URL.createObjectURL(blob);
    link.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  } catch (error) {
    if (!source) throw error;
    if (typeof source !== "string") return;
    const url = new URL(source, document.baseURI);
    if (!["https:", "http:"].includes(url.protocol)) return;
    link.href = url.href;
  }
  document.body.append(link);
  link.click();
  link.remove();
}
