import type { DocumentProps } from "react-pdf";
import type { PreviewSource } from "../../types.js";
import type { PdfFitMode, PdfRotation, PdfSize } from "../types.js";

/**
 * 将通用 PreviewSource 归一化为 react-pdf `<Document file={...} />` 所需格式。
 * - 对 ArrayBuffer / Uint8Array 执行独立拷贝，避免 pdf.js Worker 转移缓冲区后导致原数据被 detach。
 * - 对携带自定义请求头或凭证配置的 URL 包装为对象形式。
 */
export function normalizePdfSource(
  source: PreviewSource,
  httpHeaders?: Record<string, string>,
  withCredentials?: boolean,
): DocumentProps["file"] {
  if (source instanceof ArrayBuffer || source instanceof Uint8Array) {
    const data =
      source instanceof ArrayBuffer ? new Uint8Array(source.slice(0)) : new Uint8Array(source);
    return { data };
  }

  if (typeof source === "string" && (httpHeaders || withCredentials !== undefined)) {
    // react-pdf 的类型定义仅声明了 { url: string }，而底层 pdfjs-dist 实际支持 httpHeaders 与 withCredentials
    const file = { url: source, httpHeaders, withCredentials };
    return file;
  }

  return source;
}

/** 将数值限制在 [min, max] 区间内 */
export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * 根据页面原始尺寸、视口大小、旋转角度与适配模式计算最终渲染缩放比例。
 */
export function getPageScale(
  page: PdfSize | undefined,
  viewport: PdfSize,
  rotation: PdfRotation,
  fit: PdfFitMode,
  custom: number,
  min: number,
  max: number,
) {
  let scale = custom;
  if (fit !== "custom" && page && viewport.width && viewport.height) {
    // 旋转 90° 或 270° 时，页面的有效宽高互换
    const sideways = rotation === 90 || rotation === 270;
    scale = viewport.width / (sideways ? page.height : page.width);
    if (fit === "auto") scale = Math.min(1, scale);
    if (fit === "fit-page") {
      scale = Math.min(scale, viewport.height / (sideways ? page.width : page.height));
    }
  }
  return clamp(scale, min, max);
}
