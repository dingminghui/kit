export { pptxAdapter } from "./adapter.js";
export { PptxPreview } from "./components/PptxPreview.js";
export { usePptxEditorStore } from "./hooks/usePptxEditorStore.js";
export type {
  AssetRecord,
  EditableElement,
  EditablePresentation,
  EditableSlide,
  EditorCommand,
  PptxEditorHandle,
  PptxElementMeta,
  PptxExportResult,
  PptxExportWarning,
  PptxFitMode,
  PptxPresentation,
  PptxPreviewProps,
  PptxRegenerateSlideInfo,
  PptxSize,
  PptxSlideData,
  PptxViewMode,
} from "./types.js";
export { exportPptx } from "./utils/exportPptx.js";
export { AssetRegistry, normalizePresentation } from "./utils/normalize.js";
export {
  DEFAULT_STREAM_SLIDE_SIZE,
  normalizeStreamPresentation,
  normalizeStreamSlide,
  serializePresentationForSave,
} from "./utils/stream.js";
export type {
  StreamElement,
  StreamImageElement,
  StreamPresentation,
  StreamSlide,
  StreamSlideFill,
  StreamSseEvent,
  StreamTextElement,
  StreamTextRun,
} from "./utils/stream.js";
