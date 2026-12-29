import type { BaseElement, Group, Slide } from "pptxtojson";
import type { CSSProperties, MouseEvent, ReactNode, Ref } from "react";
import type { EditableElement, PptxEditorController } from "./editor/types.js";

export type PreviewSource = string | File | Blob | ArrayBuffer | Uint8Array;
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
  index?: number;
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
}
export type * from "./editor/types.js";

export type PptxStatus = "idle" | "loading" | "ready" | "error";
export interface PptxDocumentOptions {
  source?: PreviewSource;
  presentation?: PptxPresentation;
  httpHeaders?: Record<string, string>;
  withCredentials?: boolean;
  onLoadSuccess?: (info: { numSlides: number; presentation: PptxPresentation }) => void;
  onLoadProgress?: (progress: number) => void;
  onLoadError?: (error: Error) => void;
  onStatusChange?: (status: PptxStatus) => void;
}

export interface PptxViewportProps {
  fitMode?: PptxFitMode;
  scale?: number;
  minScale?: number;
  maxScale?: number;
  onScaleChange?: (scale: number) => void;
  className?: string;
  style?: CSSProperties;
}

export interface PptxViewerProps extends PptxDocumentOptions, PptxViewportProps {
  /** 预览页码从 1 开始，与 goToSlide 和 onSlideChange 一致。 */
  slide?: number;
  viewMode?: PptxViewMode;
  searchQuery?: string;
  activeMatchIndex?: number;
  fileName?: string;
  viewerRef?: Ref<PptxViewerHandle>;
  onSlideChange?: (slide: number) => void;
  onSearchStateChange?: (state: PptxSearchState) => void;
}
export interface PptxViewerHandle {
  goToSlide(slide: number): void;
  nextSlide(): void;
  prevSlide(): void;
  searchNext(): void;
  searchPrev(): void;
  goToMatch(index: number): void;
  clearSearch(): void;
  download(fileName?: string): Promise<void>;
  reload(): void;
}
export interface PptxCanvasOverlayContext {
  scale: number;
  size: PptxSize;
}

export interface PptxCanvasInteractions {
  drag?: boolean;
  resize?: boolean;
  rotate?: boolean;
  marquee?: boolean;
  inlineText?: boolean;
  keyboard?: boolean;
}

export interface PptxEditorCanvasProps extends PptxViewportProps {
  editor: PptxEditorController;
  readOnly?: boolean;
  disableKeyboard?: boolean;
  interactions?: PptxCanvasInteractions;
  visibleElementIds?: ReadonlySet<string>;
  enteringElementIds?: ReadonlySet<string>;
  renderOverlay?: (context: PptxCanvasOverlayContext) => ReactNode;
  onCanvasPointerDown?: () => void;
  onElementContextMenu?: (element: EditableElement, event: MouseEvent<HTMLDivElement>) => void;
  onCanvasContextMenu?: (event: MouseEvent<HTMLDivElement>) => void;
}
