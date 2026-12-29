import type { Slide } from "pptxtojson";
import type { PreviewRendererProps } from "../types.js";

export type PptxViewMode = "continuous" | "single";
export type PptxFitMode = "auto" | "fit-width" | "fit-page" | "custom";

export interface PptxSize {
  width: number;
  height: number;
}

export interface PptxPreviewProps extends PreviewRendererProps {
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

export interface PptxPresentation {
  slides: Slide[];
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
