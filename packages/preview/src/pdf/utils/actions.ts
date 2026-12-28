import type { PreviewSource } from "../../types.js";
import type { PdfPreviewProps } from "../types.js";

type PdfFileInput = Pick<PdfPreviewProps, "fileName" | "httpHeaders" | "withCredentials"> & {
  source: PreviewSource;
};

function resolveDownloadName({ source, fileName }: PdfFileInput) {
  if (fileName) return fileName;
  if (source instanceof File && source.name) return source.name;
  if (typeof source === "string" && !/^(blob|data):/i.test(source)) {
    try {
      const name = new URL(source, document.baseURI).pathname.split("/").pop();
      if (name) return decodeURIComponent(name);
    } catch {
      // URL 非法或包含异常百分号编码时回退默认文件名
    }
  }
  return "document.pdf";
}

async function resolvePdfBlob({ source, httpHeaders, withCredentials }: PdfFileInput) {
  let data: BlobPart;
  if (typeof source === "string") {
    const response = await fetch(source, {
      headers: httpHeaders,
      credentials: withCredentials ? "include" : "same-origin",
    });
    if (!response.ok) throw new Error(response.statusText);
    data = await response.blob();
  } else {
    data = source instanceof Uint8Array ? new Uint8Array(source) : source;
  }
  return new Blob([data], { type: "application/pdf" });
}

function triggerDownload(url: string, name: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.append(link);
  link.click();
  link.remove();
}

/** 优先转为本地 Blob 以保留下载文件名；远程 URL 跨域受限时降级为直接下载原链接 */
export async function downloadPdf(file: PdfFileInput) {
  let blob: Blob;
  try {
    blob = await resolvePdfBlob(file);
  } catch {
    if (typeof file.source !== "string") return;
    const url = new URL(file.source, document.baseURI);
    if (!["https:", "http:"].includes(url.protocol)) return;
    triggerDownload(url.href, resolveDownloadName(file));
    return;
  }

  const url = URL.createObjectURL(blob);
  triggerDownload(url, resolveDownloadName(file));
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
