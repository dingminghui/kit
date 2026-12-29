import type { ClipboardEvent, DragEvent, RefObject } from "react";
import type { Point, PptxEditorController } from "../types.js";
import {
  createTextElementFromClipboard,
  parseClipboardElements,
  PPTX_CLIPBOARD_MIME,
} from "../utils/clipboard.js";
import { toLogicalDelta } from "../utils/geometry.js";
import { imageSize } from "../utils/insert.js";

async function insertImageFile(editor: PptxEditorController, file: File, at?: Point) {
  const url = URL.createObjectURL(file);
  try {
    const dim = await imageSize(url);
    editor.insertImage({ url, width: dim.width, height: dim.height }, { name: file.name }, at);
  } catch {
    URL.revokeObjectURL(url);
  }
}

export function usePptxClipboard(
  editor: PptxEditorController,
  scale: number,
  overlayRef: RefObject<HTMLDivElement | null>,
  options: { clipboard: boolean; drop: boolean },
) {
  function onPaste(event: ClipboardEvent<HTMLDivElement>) {
    if (!options.clipboard || editor.editingElementId || editor.cropElementId) return;
    const data = event.clipboardData;
    if (!data) return;

    const internal = data.getData(PPTX_CLIPBOARD_MIME);
    if (internal) {
      const elements = parseClipboardElements(internal);
      if (elements?.length) {
        event.preventDefault();
        editor.insertElements(elements);
        return;
      }
    }

    const imageItem = Array.from(data.items).find((item) => item.type.startsWith("image/"));
    if (imageItem) {
      const file = imageItem.getAsFile();
      if (file) {
        event.preventDefault();
        void insertImageFile(editor, file);
        return;
      }
    }

    const plain = data.getData("text/plain");
    const html = data.getData("text/html");
    if (plain || html) {
      const created = createTextElementFromClipboard(editor.presentation.size, plain, html);
      if (created) {
        event.preventDefault();
        editor.insertElements([created]);
      }
    }
  }

  function onDragOver(event: DragEvent<HTMLDivElement>) {
    if (!options.drop) return;
    if (Array.from(event.dataTransfer.types).includes("Files")) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    if (!options.drop) return;
    const files = Array.from(event.dataTransfer.files).filter((file) =>
      file.type.startsWith("image/"),
    );
    if (!files.length) return;
    event.preventDefault();
    const rect = overlayRef.current?.getBoundingClientRect();
    const base = rect
      ? toLogicalDelta({ x: event.clientX - rect.left, y: event.clientY - rect.top }, scale)
      : undefined;
    files.forEach((file, index) => {
      const at = base ? { x: base.x + index * 16, y: base.y + index * 16 } : undefined;
      void insertImageFile(editor, file, at);
    });
  }

  return { onPaste, onDragOver, onDrop };
}
