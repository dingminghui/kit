import type { Fill } from "pptxtojson";
import type { PptxSlideData } from "../types.js";
import { blankSlide } from "../utils/insert.js";
import type { EditorCommand, PptxEditorState } from "./types.js";

export function pageCommands(
  read: () => PptxEditorState,
  dispatch: (command: EditorCommand) => void,
  resolveIndex: (target: string | number) => number,
) {
  function slideAt(target: string | number) {
    return read().presentation.slides[resolveIndex(target)];
  }
  return {
    addSlide(
      slide: PptxSlideData = blankSlide(),
      at = Math.min(read().activeSlideIndex + 1, read().numSlides),
    ) {
      dispatch({ type: "ADD_SLIDE", slide, index: at });
    },
    duplicateSlide(target: string | number) {
      const slide = slideAt(target);
      if (slide) dispatch({ type: "DUPLICATE_SLIDE", slideId: slide.slideId });
    },
    deleteSlide(target: string | number) {
      const slide = slideAt(target);
      if (slide) dispatch({ type: "DELETE_SLIDE", slideId: slide.slideId });
    },
    reorderSlide(from: number | string, to: number) {
      const slide = slideAt(from);
      if (slide) dispatch({ type: "REORDER_SLIDE", slideId: slide.slideId, index: to });
    },
    replaceSlide(slideId: string, slide: PptxSlideData) {
      dispatch({ type: "REPLACE_SLIDE", slideId, slide });
    },
    updateSlideFill(slideId: string, fill: Fill) {
      dispatch({ type: "UPDATE_SLIDE_FILL", slideId, fill });
    },
    updateSlideNote(slideId: string, note: string) {
      dispatch({ type: "UPDATE_SLIDE_NOTE", slideId, note });
    },
  };
}
