import type { PDFDocumentProxy } from "pdfjs-dist";
import type { CSSProperties, ReactNode, Ref } from "react";
export type PreviewSource = string | File | Blob | ArrayBuffer | Uint8Array;
export type PdfStatus = "idle" | "loading" | "ready" | "error";
export interface PdfSearchState {
  query: string;
  count: number;
  /** 从 0 开始，无命中时为 -1。 */
  activeIndex: number;
  status: "idle" | "searching" | "ready" | "error";
}
export interface PdfViewerProps {
  source?: PreviewSource | null;
  fileName?: string;
  className?: string;
  style?: CSSProperties;
  viewerRef?: Ref<PdfViewerHandle>;
  scale?: number;
  onStatusChange?: (status: PdfStatus) => void;
  /** 进度取值 0 到 1，无法确定总大小时为 undefined。 */
  onLoadProgress?: (progress: number | undefined) => void;
  onLoadError?: (error: Error) => void;
  httpHeaders?: Record<string, string>;
  withCredentials?: boolean;
  searchQuery?: string;
  activeMatchIndex?: number;
  onSearchStateChange?: (state: PdfSearchState) => void;
  renderPageOverlay?: (context: PdfPageOverlayContext) => ReactNode;
  fitMode?: PdfFitMode;
  minScale?: number;
  maxScale?: number;
  onScaleChange?: (scale: number) => void;
  page?: number;
  onPageChange?: (page: number) => void;
  onLoadSuccess?: (info: {
    numPages: number;
    outline: PdfOutlineItem[];
    pdf: PDFDocumentProxy;
  }) => void;
  viewMode?: PdfViewMode;
  rotation?: PdfRotation;
  overscan?: number;
  renderTextLayer?: boolean;
  renderAnnotationLayer?: boolean;
  workerSrc?: string;
  cMapUrl?: string;
  cMapPacked?: boolean;
  standardFontDataUrl?: string;
}
export interface PdfViewerHandle {
  download(fileName?: string): Promise<void>;
  reload(): void;
  searchNext(): void;
  searchPrev(): void;
  goToMatch(index: number): void;
  /** 通过 onSearchStateChange 请求清空，宿主需同步更新 searchQuery。 */
  clearSearch(): void;
  goToPage(page: number): void;
  nextPage(): void;
  prevPage(): void;
}
export interface PdfThumbnailProps {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  width?: number;
  height?: number;
  scale?: number;
  rotation?: PdfRotation;
  className?: string;
  style?: CSSProperties;
  onLoadError?: (error: Error) => void;
}
export interface PdfOutlineItem {
  title: string;
  pageNumber?: number;
  items: PdfOutlineItem[];
}
export type PdfViewMode = "continuous" | "single";
export type PdfFitMode = "auto" | "fit-width" | "fit-page" | "custom";
export type PdfRotation = 0 | 90 | 180 | 270;

export interface PdfPageOverlayContext {
  pageNumber: number;
  scale: number;
  width: number;
  height: number;
  rotation: PdfRotation;
}

export interface PdfSize {
  width: number;
  height: number;
}

/** 单页在 100% 缩放下的原始尺寸与 PDF 自带旋转角度 */
export interface PdfPageSize extends PdfSize {
  rotation: number;
}
