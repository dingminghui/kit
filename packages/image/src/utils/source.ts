import type { PreviewSource } from "../types.js";

export function imageUrl(source: PreviewSource) {
  if (typeof source === "string") return source;
  if (source instanceof Blob) return URL.createObjectURL(source);
  const bytes = new Uint8Array(source);
  const prefix = new TextDecoder().decode(bytes.subarray(0, 512));
  const type = /<svg[\s>]/i.test(prefix) ? "image/svg+xml" : "";
  return URL.createObjectURL(new Blob([bytes], { type }));
}

export async function downloadImage(source: PreviewSource, url: string, fileName?: string) {
  const link = document.createElement("a");
  link.download = fileName || (source instanceof File && source.name) || "图片";
  let temporary: string | undefined;
  if (typeof source === "string" && !/^(blob|data):/i.test(source)) {
    const remote = new URL(source, document.baseURI);
    if (!["http:", "https:"].includes(remote.protocol)) return;
    try {
      const response = await fetch(remote);
      if (!response.ok) throw new Error(response.statusText);
      temporary = URL.createObjectURL(await response.blob());
    } catch {
      // 跨域图片可显示但不一定允许读取。
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
  }
  link.href = temporary ?? url;
  link.click();
  if (temporary) window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
