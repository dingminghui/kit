import { useRef } from "react";
import type { EditableElement } from "../types.js";
import { insertionPrefix } from "../utils/commands.js";
import type { PptxEditorStore } from "./usePptxEditorStore.js";

export function usePptxClipboard(
  editor: PptxEditorStore,
  slideId: string,
  select: (ids: string[]) => void,
) {
  const copied = useRef<EditableElement[]>([]);

  function copy(items: EditableElement[]) {
    if (items.length) copied.current = items;
  }

  function paste(source = copied.current) {
    if (!source.length) return;
    const elements = source.map((item) => ({ ...item, left: item.left + 16, top: item.top + 16 }));
    editor.commitCommand({ type: "INSERT_ELEMENTS", slideId, elements });
    select(elements.map((_, index) => `${insertionPrefix(editor.nextVersion)}/${index}`));
  }

  return { copy, paste, duplicate: (items: EditableElement[]) => paste(items) };
}
