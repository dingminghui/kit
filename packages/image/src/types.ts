import type { CSSProperties, Ref } from "react";

export type PreviewSource = string | File | Blob | ArrayBuffer | Uint8Array;
export type ImageStatus = "idle" | "loading" | "ready" | "error";

export interface ImageViewerProps {
  source?: PreviewSource | null;
  fileName?: string;
  className?: string;
  style?: CSSProperties;
  viewerRef?: Ref<ImageViewerHandle>;
  scale?: number;
  onStatusChange?: (status: ImageStatus) => void;
  /** 进度取值 0 到 1，无法确定总大小时为 undefined。 */
  onLoadProgress?: (progress: number | undefined) => void;
  onLoadError?: (error: Error) => void;

  fitMode?: ImageFitMode;
  minScale?: number;
  maxScale?: number;
  onScaleChange?: (scale: number) => void;

  alt?: string;
  rotation?: ImageRotation;
  flipH?: boolean;
  flipV?: boolean;
  pan?: ImagePan;
  draggable?: boolean;
  wheelZoom?: boolean;
  onRotationChange?: (rotation: ImageRotation) => void;
  onPanChange?: (pan: ImagePan) => void;
  onFitModeChange?: (fit: ImageFitMode) => void;
  onFlipChange?: (flipH: boolean, flipV: boolean) => void;
  onLoadSuccess?: (info: { naturalWidth: number; naturalHeight: number }) => void;
}
export interface ImageViewerHandle {
  download(fileName?: string): Promise<void>;
  reload(): void;

  resetView(): void;
  zoomIn(step?: number): void;
  zoomOut(step?: number): void;
  rotate(delta?: number): void;
}
export type ImageFitMode = "contain" | "actual" | "custom";
export type ImageRotation = 0 | 90 | 180 | 270;
export interface ImagePan {
  x: number;
  y: number;
}
