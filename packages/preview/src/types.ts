import type { ComponentType } from "react";

export type PreviewSource = string | File | Blob | ArrayBuffer | Uint8Array;

export type PreviewFormat = "pdf" | "docx" | "excel" | "pptx" | "image" | "unknown";

export interface PreviewRendererProps {
  source?: PreviewSource;
  fileName?: string;
  mimeType?: string;
}

export interface PreviewAdapter {
  readonly id: string;
  readonly label: string;
  readonly extensions: readonly string[];
  readonly mimeTypes?: readonly string[];
  readonly component: ComponentType<PreviewRendererProps>;
}

export interface FilePreviewProps {
  source?: PreviewSource;
  fileName?: string;
  mimeType?: string;
  adapters?: readonly PreviewAdapter[];
  activeAdapterId?: string;
  rendererProps?: Record<string, unknown>;
  className?: string;
}
