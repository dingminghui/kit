import type { KeyboardEvent } from "react";
import type { EditableElement, GeometryUpdate, Point } from "../types.js";
import type { GroupElement } from "../utils/group.js";
import { canEnter } from "../utils/group.js";
import { usePptxClipboard } from "./usePptxClipboard.js";
import type { PptxEditorStore } from "./usePptxEditorStore.js";

const directions: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

interface KeyOptions {
  editor: PptxEditorStore;
  slideId: string;
  selected: EditableElement[];
  localSelected: EditableElement[];
  select: (ids: string[]) => void;
  selectRoot: (ids: string[]) => void;
  groupSelected: () => void;
  ungroup: (group: GroupElement) => void;
  commitGeometry: (updates: GeometryUpdate[]) => void;
  editingElementId: string | null;
  cancel: () => void;
  dragging: () => boolean;
}

export function usePptxCanvasKeys({
  editor,
  slideId,
  selected,
  localSelected,
  select,
  selectRoot,
  groupSelected,
  ungroup,
  commitGeometry,
  editingElementId,
  cancel,
  dragging,
}: KeyOptions) {
  const clipboard = usePptxClipboard(editor, slideId, selectRoot);
  return (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      cancel();
      return;
    }
    if (editingElementId || dragging()) {
      event.stopPropagation();
      return;
    }
    if (event.altKey || event.target !== event.currentTarget) return;
    if (event.metaKey || event.ctrlKey) {
      switch (event.key.toLowerCase()) {
        case "z":
          if (event.shiftKey) editor.redo();
          else editor.undo();
          break;
        case "y":
          editor.redo();
          break;
        case "c":
          clipboard.copy(selected);
          break;
        case "v":
          clipboard.paste();
          break;
        case "d":
          clipboard.duplicate(selected);
          break;
        case "g":
          if (event.shiftKey) {
            if (localSelected.length === 1 && canEnter(localSelected[0])) ungroup(localSelected[0]);
          } else {
            groupSelected();
          }
          break;
        default:
          return;
      }
    } else if (event.key === "Delete" || event.key === "Backspace") {
      if (!selected.length) return;
      editor.commitCommand({
        type: "DELETE_ELEMENTS",
        slideId,
        ids: selected.map((item) => item.uid),
      });
      select([]);
    } else {
      const dir = directions[event.key];
      if (!dir || !selected.length) return;
      const step = event.shiftKey ? 10 : 1;
      commitGeometry(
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
