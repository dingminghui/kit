import { downloadBlob, resolveDownloadName } from "../utils/actions.js";
import { exportPptx } from "../utils/exportPptx.js";
import type { AssetRegistry } from "../utils/normalize.js";
import { serializePresentationForSave } from "../utils/stream.js";
import type { EditablePresentation, EditableSlide, UsePptxEditorOptions } from "./types.js";

export function editorOutput(
  snapshot: () => EditablePresentation,
  getOptions: () => UsePptxEditorOptions,
  owned: AssetRegistry,
  publish: () => void,
  initialSlides: ReadonlyMap<string, EditableSlide>,
) {
  let exportsInFlight = 0;
  async function output(download: boolean, name?: string) {
    const presentation = snapshot();
    const options = getOptions();
    const preservedSlideIds = new Set<string>();
    if (options.sourceBuffer) {
      for (const slide of presentation.slides) {
        if (slide === initialSlides.get(slide.slideId)) preservedSlideIds.add(slide.slideId);
      }
    }
    const fileName = resolveDownloadName(undefined, name || options.fileName).replace(
      /(?:\.pptx)?$/i,
      ".pptx",
    );
    exportsInFlight++;
    publish();
    try {
      const result = await exportPptx(presentation, options.assets ?? owned, {
        sourceBuffer: options.sourceBuffer,
        preservedSlideIds,
      });
      if (download) downloadBlob(result.blob, fileName);
      options.onExportSuccess?.({ ...result, fileName });
      return result;
    } catch (reason) {
      const error = reason instanceof Error ? reason : new Error("演示文稿导出失败");
      options.onExportError?.(error);
      throw error;
    } finally {
      exportsInFlight--;
      publish();
    }
  }
  return {
    busy: () => exportsInFlight > 0,
    actions: {
      serialize: () => serializePresentationForSave(snapshot()),
      exportPptx: () => output(false),
      downloadPptx: (fileName?: string) => output(true, fileName),
    },
  };
}
