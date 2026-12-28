import type { PreviewRendererProps } from "../types.js";

export type PdfViewMode = "continuous" | "single";
export type PdfFitMode = "auto" | "fit-width" | "fit-page" | "custom";
export type PdfSidebarTab = "thumbnails" | "outline";
export type PdfRotation = 0 | 90 | 180 | 270;

export interface PdfSize {
  width: number;
  height: number;
}

/** 单页在 100% 缩放下的原始尺寸与 PDF 自带旋转角度 */
export interface PdfPageSize extends PdfSize {
  rotation: number;
}

export interface PdfPreviewProps extends PreviewRendererProps {
  className?: string;
  defaultSidebarOpen?: boolean;
  defaultSidebarTab?: PdfSidebarTab;
  /** 连续滚动时在可视区前后各额外预渲染的页数，默认 2 */
  overscan?: number;
  defaultViewMode?: PdfViewMode;
  defaultFitMode?: PdfFitMode;
  defaultScale?: number;
  minScale?: number;
  maxScale?: number;
  scaleStep?: number;
  showToolbar?: boolean;
  renderTextLayer?: boolean;
  renderAnnotationLayer?: boolean;
  httpHeaders?: Record<string, string>;
  withCredentials?: boolean;
  workerSrc?: string;
  cMapUrl?: string;
  /** CMap 是否为压缩格式（.bcmap），默认 true */
  cMapPacked?: boolean;
  standardFontDataUrl?: string;
  onLoadSuccess?: (info: { numPages: number }) => void;
  onLoadError?: (error: Error) => void;
  onPageChange?: (page: number) => void;
}
