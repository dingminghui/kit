import type { BaseElement, Group, Slide } from "pptxtojson";
import type { Ref } from "react";
import type { PreviewRendererProps } from "../types.js";
import type { EditablePresentation, EditableSlide } from "./editor/types.js";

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

export interface PptxRegenerateSlideInfo {
  slideId: string;
  index: number;
  slide: EditableSlide;
}

export interface PptxEditorHandle {
  appendSlide: (slide: PptxSlideData, options?: { slideId?: string; index?: number }) => void;
  replaceSlide: (slideId: string, slide: PptxSlideData) => void;
  getPresentation: () => EditablePresentation;
  markSaved: (version?: number) => void;
  exportPptx: () => Promise<PptxExportResult>;
}

export interface PptxPreviewProps extends PreviewRendererProps {
  presentation?: PptxPresentation;
  documentKey?: string | number;
  editable?: boolean;
  editorRef?: Ref<PptxEditorHandle>;
  onExport?: (result: PptxExportResult & { fileName: string }) => void | Promise<void>;
  onDirtyChange?: (dirty: boolean) => void;
  onPresentationChange?: (
    presentation: EditablePresentation,
    meta: { version: number; isDirty: boolean },
  ) => void;
  onRegenerateSlide?: (info: PptxRegenerateSlideInfo) => void | Promise<PptxSlideData | void>;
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

export interface PptxElementMeta {
  name?: string;
  locked?: boolean;
  role?: string;
}

// pptxtojson 的 Group 声明只允许一层，编辑器需要保留嵌套组合与锁定元信息。
export type PptxElement = (BaseElement | (Omit<Group, "elements"> & { elements: PptxElement[] })) &
  PptxElementMeta;
export type PptxSlideData = Omit<Slide, "elements" | "layoutElements"> & {
  slideId?: string;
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
