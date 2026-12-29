import { pdfjs } from "react-pdf";

/**
 * 配置 pdfjs-dist 的 Web Worker 脚本地址。
 * 若未显式传入 workerSrc 且尚未配置（或仍为 react-pdf 默认的裸文件名占位值），
 * 则自动解析当前包内置的 pdf.worker.min.mjs 地址。
 */
export function configurePdfWorker(workerSrc?: string) {
  const options = pdfjs.GlobalWorkerOptions;
  // react-pdf 在模块导入时会把 workerSrc 初始化为裸文件名 "pdf.worker.mjs"
  if (!workerSrc && options.workerSrc && options.workerSrc !== "pdf.worker.mjs") return;

  const url =
    workerSrc || new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  if (options.workerSrc !== url) {
    options.workerSrc = url;
  }
}

const PDFJS_CDN_BASE = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/`;

/** 默认中文 CMap 资源目录（用于正确渲染中日韩字符） */
export const defaultCMapUrl = `${PDFJS_CDN_BASE}cmaps/`;

/** 默认标准字体资源目录（用于避免部分印章或内置字体缺字） */
export const defaultFontUrl = `${PDFJS_CDN_BASE}standard_fonts/`;
