import type { PreviewSource } from "../../types.js";
import type { PptxFitMode, PptxSize } from "../types.js";

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function validatePptx(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
    throw new Error("暂不支持旧版二进制 .ppt 格式，请转换为 .pptx 或 .pdf 后再预览");
  }
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error("当前文件不是有效的 .pptx 演示文稿");
  }
}

export function pptxBlob(buffer: ArrayBuffer) {
  return new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  });
}

export async function readPptxSource(
  source: PreviewSource,
  options: RequestInit,
  onProgress: (value: number) => void,
): Promise<ArrayBuffer> {
  if (source instanceof ArrayBuffer) return source;
  if (source instanceof Uint8Array) return new Uint8Array(source).buffer;
  if (typeof source !== "string") return source.arrayBuffer();

  const response = await fetch(source, options);
  if (!response.ok) throw new Error(`演示文稿请求失败（HTTP ${response.status}）`);
  const total = Number(response.headers.get("Content-Length"));
  if (!response.body || !(total > 0)) return response.arrayBuffer();

  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let loaded = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      onProgress(clamp(loaded / total, 0, 1));
    }
  } finally {
    reader.releaseLock();
  }
  return new Blob(chunks).arrayBuffer();
}

export function getSlideScale(
  size: PptxSize,
  viewport: PptxSize,
  fitMode: PptxFitMode,
  zoom: number,
  minScale: number,
  maxScale: number,
) {
  let scale = zoom;
  if (fitMode !== "custom" && viewport.width > 0 && size.width > 0) {
    scale = viewport.width / size.width;
    if (fitMode !== "fit-width" && viewport.height > 0 && size.height > 0) {
      scale = Math.min(scale, viewport.height / size.height);
    }
    if (fitMode === "auto") scale = Math.min(1, scale);
  }
  return clamp(scale, minScale, maxScale);
}
