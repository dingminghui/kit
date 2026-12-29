import type { Image, Shape, Text } from "pptxtojson";
import type { PptxElement } from "../types.js";
import { alignElements } from "../utils/align.js";
import { canEnter } from "../utils/group.js";
import { createImage, createShape, createTextBox } from "../utils/insert.js";
import type {
  AlignAction,
  EditableElement,
  EditorCommand,
  ElementPropsPatch,
  GeometryUpdate,
  LayerAction,
  LocalImage,
  PptxEditorState,
  ShapeKind,
} from "./types.js";

type InsertOptions<T> = Partial<Omit<T, "type">> & { name?: string; locked?: boolean };
type SlideCommand = Exclude<EditorCommand, { type: "ADD_SLIDE" }>;
type WithoutSlide<T> = T extends SlideCommand ? Omit<T, "slideId"> : never;

export function elementCommands(
  read: () => PptxEditorState,
  dispatch: (command: EditorCommand) => void,
  select: (ids: string[], path?: string[]) => void,
  updateGeometry: (updates: GeometryUpdate[]) => void,
  finishTextEdit: () => void,
) {
  let clipboard: EditableElement[] = [];
  function apply(command: WithoutSlide<SlideCommand>) {
    const { activeSlideId } = read();
    if (activeSlideId) dispatch({ ...command, slideId: activeSlideId });
  }
  function insertElements(elements: PptxElement[]) {
    if (!elements.length || !read().activeSlide) return;
    finishTextEdit();
    apply({ type: "INSERT_ELEMENTS", elements });
    select(
      read()
        .activeSlide!.elements.slice(-elements.length)
        .map((item) => item.uid),
      [],
    );
  }
  function deleteElements(ids = read().selectedIds) {
    if (ids.length) apply({ type: "DELETE_ELEMENTS", ids });
  }
  function duplicate(items: EditableElement[]) {
    insertElements(items.map((item) => ({ ...item, left: item.left + 16, top: item.top + 16 })));
  }
  function copy() {
    if (read().selectedIds.length) clipboard = read().selectedElements;
  }
  function updateElementProps(uid: string, props: ElementPropsPatch) {
    apply({ type: "UPDATE_ELEMENT_PROPS", uid, props });
  }
  return {
    clearClipboard() {
      clipboard = [];
    },
    actions: {
      insertElements,
      deleteElements,
      updateElementProps,
      insertText(options: InsertOptions<Text> = {}) {
        insertElements([{ ...createTextBox(read().presentation.size), ...options }]);
      },
      insertShape(kind: ShapeKind, options: InsertOptions<Shape> = {}) {
        const { size, themeColors } = read().presentation;
        insertElements([
          { ...createShape(size, kind, themeColors[4] || themeColors[0] || "#4472c4"), ...options },
        ]);
      },
      insertImage(image: LocalImage, options: InsertOptions<Image> = {}) {
        insertElements([{ ...createImage(read().presentation.size, image), ...options }]);
      },
      setElementLocked(uid: string, locked: boolean) {
        apply({ type: "SET_ELEMENT_LOCKED", uid, locked });
      },
      renameElement(uid: string, name: string) {
        updateElementProps(uid, { name });
      },
      reorderElement(uid: string, index: number) {
        apply({ type: "REORDER_ELEMENT", uid, index });
      },
      reorderZIndex(action: LayerAction, ids = read().selectedIds) {
        apply({ type: "REORDER_ZINDEX", action, ids });
      },
      alignElements(action: AlignAction, ids = read().selectedIds) {
        updateGeometry(
          alignElements(
            read().scopeElements.filter((item) => ids.includes(item.uid)),
            action,
          ),
        );
      },
      groupSelected() {
        const { selectedIds: ids } = read();
        if (ids.length < 2) return;
        const groupUid = "group-" + globalThis.crypto.getRandomValues(new Uint32Array(2)).join("-");
        apply({ type: "GROUP_ELEMENTS", ids, groupUid });
        select([groupUid]);
      },
      ungroup(groupUid = read().selectedIds[0]) {
        const group = read().scopeElements.find((item) => item.uid === groupUid);
        if (!group || !canEnter(group)) return;
        apply({ type: "UNGROUP_ELEMENTS", ids: [groupUid] });
        select(group.elements.map((item) => item.uid));
      },
      enterGroup(uid: string) {
        const group = read().scopeElements.find((item) => item.uid === uid);
        if (group && canEnter(group)) select([], [...read().activeGroupPath, uid]);
      },
      exitGroup() {
        const { activeGroup, activeGroupPath } = read();
        if (activeGroup) select([activeGroup.uid], activeGroupPath.slice(0, -1));
      },
      copy,
      cut() {
        copy();
        deleteElements();
      },
      paste() {
        duplicate(clipboard);
      },
      duplicateSelected() {
        duplicate(read().selectedElements);
      },
    },
  };
}
