import type { PreviewRendererProps } from "../types.js";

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

export interface DocxPreviewProps extends PreviewRendererProps, DocxRenderOptions {
  className?: string;
  showToolbar?: boolean;
  defaultSidebarOpen?: boolean;
  defaultFitMode?: DocxFitMode;
  defaultScale?: number;
  minScale?: number;
  maxScale?: number;
  scaleStep?: number;
  httpHeaders?: Record<string, string>;
  withCredentials?: boolean;
  onLoadSuccess?: (info: { numPages: number }) => void;
  onLoadError?: (error: Error) => void;
  onPageChange?: (page: number) => void;
}

export interface DocxOutlineItem {
  title: string;
  level: number;
  pageNumber: number;
  element: HTMLElement;
  items: DocxOutlineItem[];
}

export interface DocxSearchState {
  query: string;
  count: number;
  activeMatchIndex: number;
  status: string;
  changeQuery: (value: string) => void;
  goToPrevMatch: () => void;
  goToNextMatch: () => void;
}

export interface DocxLayout {
  root: ShadowRoot;
  pages: HTMLElement[];
  headings: Map<string, number>;
  width: number;
  height: number;
}
