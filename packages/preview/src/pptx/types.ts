import type { BaseElement, Group, Slide } from "pptxtojson";
import type { PreviewRendererProps } from "../types.js";

export type PptxViewMode = "continuous" | "single";
export type PptxFitMode = "auto" | "fit-width" | "fit-page" | "custom";

export interface PptxSize {
  width: number;
  height: number;
}

export interface PptxExportWarning {
  slideNumber: number;
  elementId?: string;
  elementType?: string;
  message: string;
}

export interface PptxExportResult {
  blob: Blob;
  buffer: ArrayBuffer;
  warnings: PptxExportWarning[];
}

export interface PptxPreviewProps extends PreviewRendererProps {
  editable?: boolean;
  onExport?: (result: PptxExportResult & { fileName: string }) => void;
  onDirtyChange?: (dirty: boolean) => void;
  className?: string;
  defaultSidebarOpen?: boolean;
  defaultViewMode?: PptxViewMode;
  defaultFitMode?: PptxFitMode;
  defaultScale?: number;
  minScale?: number;
  maxScale?: number;
  scaleStep?: number;
  showToolbar?: boolean;
  httpHeaders?: Record<string, string>;
  withCredentials?: boolean;
  onLoadSuccess?: (info: { numSlides: number }) => void;
  onLoadError?: (error: Error) => void;
  onSlideChange?: (slide: number) => void;
}

// pptxtojson 的 Group 声明只允许一层，编辑器需要保留嵌套组合。
export type PptxElement = BaseElement | (Omit<Group, "elements"> & { elements: PptxElement[] });
export type PptxSlideData = Omit<Slide, "elements" | "layoutElements"> & {
  elements: PptxElement[];
  layoutElements: PptxElement[];
};

export interface PptxPresentation {
  slides: PptxSlideData[];
  size: PptxSize;
  themeColors: string[];
  usedFonts: string[];
  slideTexts: string[];
}

export interface PptxSearchMatch {
  slideNumber: number;
  index: number;
  length: number;
}

export interface PptxSearchState {
  query: string;
  matches: PptxSearchMatch[];
  count: number;
  activeMatchIndex: number;
  status: string;
  changeQuery: (value: string) => void;
  goToPrevMatch: () => void;
  goToNextMatch: () => void;
}
export type * from "./editor/types.js";
