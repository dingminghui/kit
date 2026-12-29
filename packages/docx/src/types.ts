import type { CSSProperties, ReactNode, Ref } from "react";

export type PreviewSource = string | File | Blob | ArrayBuffer | Uint8Array;
export type DocxStatus = "idle" | "loading" | "ready" | "error";
export interface DocxSearchState {
  query: string;
  count: number;
  /** 从 0 开始，无命中时为 -1。 */
  activeIndex: number;
  status: "idle" | "searching" | "ready" | "error";
}
export interface DocxViewerProps extends DocxRenderOptions {
  source?: PreviewSource | null;
  fileName?: string;
  className?: string;
  style?: CSSProperties;
  viewerRef?: Ref<DocxViewerHandle>;
  scale?: number;
  onStatusChange?: (status: DocxStatus) => void;
  /** 进度取值 0 到 1，无法确定总大小时为 undefined。 */
  onLoadProgress?: (progress: number | undefined) => void;
  onLoadError?: (error: Error) => void;
  httpHeaders?: Record<string, string>;
  withCredentials?: boolean;
  searchQuery?: string;
  activeMatchIndex?: number;
  onSearchStateChange?: (state: DocxSearchState) => void;
  renderOverlay?: (context: DocxOverlayContext) => ReactNode;
  fitMode?: DocxFitMode;
  minScale?: number;
  maxScale?: number;
  onScaleChange?: (scale: number) => void;
  page?: number;
  onPageChange?: (page: number) => void;
  onLoadSuccess?: (info: { numPages: number; outline: DocxOutlineItem[] }) => void;
  onOutlineChange?: (outline: DocxOutlineItem[]) => void;
}
export interface DocxViewerHandle {
  download(fileName?: string): void;
  reload(): void;
  searchNext(): void;
  searchPrev(): void;
  goToMatch(index: number): void;
  /** 通过 onSearchStateChange 请求清空，宿主需同步更新 searchQuery。 */
  clearSearch(): void;
  goToPage(page: number): void;
  scrollToOutlineItem(item: DocxOutlineItem): void;
}

export type DocxFitMode = "auto" | "fit-width" | "custom";

export interface DocxRenderOptions {
  breakPages?: boolean;
  ignoreWidth?: boolean;
  ignoreHeight?: boolean;
  ignoreFonts?: boolean;
  renderHeaders?: boolean;
  renderFooters?: boolean;
  renderFootnotes?: boolean;
  renderEndnotes?: boolean;
  renderChanges?: boolean;
  useBase64URL?: boolean;
}

export interface DocxOutlineItem {
  title: string;
  level: number;
  pageNumber: number;
  element: HTMLElement;
  items: DocxOutlineItem[];
}

export interface DocxOverlayContext {
  scale: number;
  width: number;
  height: number;
  numPages: number;
}

export interface DocxLayout {
  root: ShadowRoot;
  pages: HTMLElement[];
  headings: Map<string, number>;
  width: number;
  height: number;
}
