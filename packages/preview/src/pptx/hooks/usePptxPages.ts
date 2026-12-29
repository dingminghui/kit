import { useLayoutEffect, useRef } from "react";
import { blankSlide, dropIndex } from "../utils/insert.js";
import type { PptxEditorStore } from "./usePptxEditorStore.js";

export function usePptxPages(
  editor: PptxEditorStore,
  slide: number,
  navigate: (page: number) => void,
) {
  const { slides } = editor.presentation;
  const target = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (target.current === null) return;
    navigate(target.current);
    target.current = null;
  }, [slides, navigate]);

  function add() {
    target.current = slide + 1;
    editor.commitCommand({ type: "ADD_SLIDE", slide: blankSlide(), index: slide });
  }

  function duplicate(index: number) {
    target.current = index + 2;
    editor.commitCommand({ type: "DUPLICATE_SLIDE", slideId: slides[index].slideId });
  }

  function remove(index: number) {
    if (slides.length <= 1) return;
    target.current = Math.min(slides.length - 1, slide - Number(index < slide - 1));
    editor.commitCommand({ type: "DELETE_SLIDE", slideId: slides[index].slideId });
  }

  function move(from: number, index: number) {
    if (from === index) {
      navigate(index + 1);
      return;
    }
    target.current = index + 1;
    editor.commitCommand({ type: "REORDER_SLIDE", slideId: slides[from].slideId, index });
  }

  function reorder(from: number, boundary: number) {
    move(from, dropIndex(from, boundary));
  }

  return { add, duplicate, remove, reorder, move };
}
