import type { KeyboardEvent } from "react";
import type { Point, PptxEditorController } from "../types.js";

const directions: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};
export function canvasKeys(editor: PptxEditorController, cancel: () => void) {
  return (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      event.target !== event.currentTarget ||
      event.altKey
    )
      return;
    const selected = editor.selectedElements.filter((item) => !item.locked);
    if (event.key === "Escape") cancel();
    else if (editor.editingElementId || editor.isPreviewing) return;
    else if (event.metaKey || event.ctrlKey) {
      switch (event.key.toLowerCase()) {
        case "z":
          if (event.shiftKey) editor.redo();
          else editor.undo();
          break;
        case "y":
          editor.redo();
          break;
        case "c":
          editor.copy();
          break;
        case "x":
          editor.cut();
          break;
        case "v":
          editor.paste();
          break;
        case "d":
          editor.duplicateSelected();
          break;
        case "g":
          if (event.shiftKey) editor.ungroup();
          else editor.groupSelected();
          break;
        case "a":
          editor.selectElements(
            editor.scopeElements.filter((item) => !item.locked).map((item) => item.uid),
          );
          break;
        case "]":
          if (selected.length) {
            editor.reorderZIndex(
              event.shiftKey ? "front" : "forward",
              selected.map((item) => item.uid),
            );
          }
          break;
        case "[":
          if (selected.length) {
            editor.reorderZIndex(
              event.shiftKey ? "back" : "backward",
              selected.map((item) => item.uid),
            );
          }
          break;
        case "l":
          if (editor.selectedElements.length) {
            const shouldLock = editor.selectedElements.some((item) => !item.locked);
            for (const item of editor.selectedElements) {
              editor.setElementLocked(item.uid, shouldLock);
            }
          }
          break;
        default:
          return;
      }
    } else if (event.key === "Delete" || event.key === "Backspace") {
      editor.deleteElements(selected.map((item) => item.uid));
    } else {
      const dir = directions[event.key];
      if (!dir || !selected.length) return;
      const step = event.shiftKey ? 10 : 1;
      editor.updateElementsGeometry(
        selected.map(({ uid, left, top }) => ({
          uid,
          left: left + dir.x * step,
          top: top + dir.y * step,
        })),
      );
    }
    event.preventDefault();
  };
}
