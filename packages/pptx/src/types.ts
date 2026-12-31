import type { BaseElement, Group, Slide } from "pptxtojson";
import type { CSSProperties, MouseEvent, ReactNode, Ref } from "react";
import type {
  EditableElement,
  EditableSlide as EditorSlide,
  PptxEditorController,
} from "./editor/types.js";
import type { ChartElement } from "./utils/chartEdit.js";

export type PreviewSource = string | File | Blob | ArrayBuffer | Uint8Array;
export type PptxViewMode = "continuous" | "single";
export type PptxFitMode = "auto" | "fit-width" | "fit-page" | "custom";

export interface PptxSize {
  width: number;
  height: number;
}

export type PptxExportWarningSeverity = "info" | "lossy" | "skipped";

export interface PptxExportWarning {
  slideNumber: number;
  elementId?: string;
  elementType?: string;
  message: string;
  code?: string;
  severity?: PptxExportWarningSeverity;
}

export type PptxSourceFeatureCode =
  | "transition-dropped"
  | "animation-dropped"
  | "narration-dropped"
  | "chartex-dropped"
  | "smartart-flattened"
  | "layout-flattened";

export interface PptxSourceFeature {
  code: PptxSourceFeatureCode;
  severity: PptxExportWarningSeverity;
  message: string;
}

export interface PptxSourceReport {
  slides: Record<number, PptxSourceFeature[]>;
}

export interface PptxExportOptions {
  sourceReport?: PptxSourceReport;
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
  posterBlob?: string;
  /** 不可编辑原生对象（如 OMML 公式）的原始 OOXML 片段，导出时按最新几何坐标无损写回。 */
  rawOoxml?: string;
}

// pptxtojson 的 Group 声明只允许一层，编辑器需要保留嵌套组合与锁定元信息。
export type PptxElement = (
  | Exclude<BaseElement, { type: "chart" }>
  | ChartElement
  | (Omit<Group, "elements"> & { elements: PptxElement[] })
) &
  PptxElementMeta;
export type PptxSlideData = Omit<Slide, "elements" | "layoutElements"> & {
  sourceSlideNumber?: number;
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
export type EditableSlide = EditorSlide & Pick<PptxSlideData, "sourceSlideNumber">;
export type EditablePresentation = Omit<PptxPresentation, "slides"> & { slides: EditableSlide[] };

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

export interface PptxWebFontSource {
  url?: string;
  format?: string;
  local?: string | string[];
  weight?: string;
  style?: string;
  unicodeRange?: string;
}

export type PptxFontSource = string | PptxWebFontSource | readonly PptxWebFontSource[];
export type PptxFontMap = Record<string, PptxFontSource>;

export interface PptxFontOptions {
  /** 原始字体名到渲染字体源（本地字体链或 WebFont URL）的映射，仅影响渲染，导出保留原字体名。 */
  fontMap?: PptxFontMap;
  onMissingFonts?: (fonts: string[]) => void;
}

export interface PptxViewportProps extends PptxFontOptions {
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
  /** 连续模式下可视区前后预挂载的页数，默认 2。 */
  overscan?: number;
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

export interface PptxPresenterHandle {
  goToSlide(slide: number): void;
  nextSlide(): void;
  prevSlide(): void;
  enterFullscreen(): Promise<void>;
  exitFullscreen(): Promise<void>;
  toggleFullscreen(): Promise<void>;
  reload(): void;
}

export interface PptxPresenterProps extends PptxDocumentOptions, PptxFontOptions {
  /** 放映页码从 1 开始，与 PptxViewer 保持一致。 */
  slide?: number;
  onSlideChange?: (slide: number) => void;
  onExit?: () => void;
  onFullscreenChange?: (fullscreen: boolean) => void;
  autoFullscreen?: boolean;
  clickToAdvance?: boolean;
  minScale?: number;
  maxScale?: number;
  onScaleChange?: (scale: number) => void;
  visibleElementIds?: ReadonlySet<string>;
  enteringElementIds?: ReadonlySet<string>;
  renderNotes?: (slide: PptxSlideData, index: number) => ReactNode;
  presenterRef?: Ref<PptxPresenterHandle>;
  className?: string;
  style?: CSSProperties;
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
  clipboard?: boolean;
  drop?: boolean;
  crop?: boolean;
  zoom?: boolean;
  pan?: boolean;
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
