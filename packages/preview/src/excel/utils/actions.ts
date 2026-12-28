import type { PreviewSource } from "../../types.js";
import type { Workbook } from "../types.js";

function downloadName(source: PreviewSource, format: Workbook["format"], fileName?: string) {
  if (fileName) return fileName;
  if (source instanceof File && source.name) return source.name;
  if (typeof source === "string" && !/^(blob|data):/i.test(source)) {
    try {
      const name = new URL(source, document.baseURI).pathname.split("/").pop();
      if (name) return decodeURIComponent(name);
    } catch {
      // 文件名编码异常时使用默认名称。
    }
  }
  return "表格." + format;
}

export function downloadExcel(
  buffer: ArrayBuffer,
  source: PreviewSource,
  format: Workbook["format"],
  fileName?: string,
) {
  const link = document.createElement("a");
  link.download = downloadName(source, format, fileName);
  const type =
    format === "csv"
      ? "text/csv"
      : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const url = URL.createObjectURL(new Blob([buffer], { type }));
  link.href = url;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return "已复制";
  } catch {
    return "复制失败，请检查剪贴板权限";
  }
}
