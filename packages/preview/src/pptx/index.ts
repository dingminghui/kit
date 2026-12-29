export { pptxAdapter } from "./adapter.js";
export { PptxPreview } from "./components/PptxPreview.js";
export { usePptxEditorStore } from "./hooks/usePptxEditorStore.js";
export type {
  AssetRecord,
  EditableElement,
  EditablePresentation,
  EditableSlide,
  EditorCommand,
  PptxExportResult,
  PptxExportWarning,
  PptxFitMode,
  PptxPresentation,
  PptxPreviewProps,
  PptxSize,
  PptxViewMode,
} from "./types.js";
export { exportPptx } from "./utils/exportPptx.js";
export { AssetRegistry, normalizePresentation } from "./utils/normalize.js";
