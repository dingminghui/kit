import type { Chart, Image, Shape, Table, Text } from "pptxtojson";
import type { PptxElement } from "../types.js";
import { alignElements } from "../utils/align.js";
import type { ChartPatch, EditableChartType } from "../utils/chartEdit.js";
import { createChart, isEditableChartType } from "../utils/chartEdit.js";
import { PPTX_CLIPBOARD_MIME, serializeClipboardElements } from "../utils/clipboard.js";
import { canEnter, findElementPath } from "../utils/group.js";
import { createImage, createShape, createTextBox } from "../utils/insert.js";
import { createTable } from "../utils/table.js";
import type {
  AlignAction,
  EditableElement,
  EditorCommand,
  ElementPropsPatch,
  GeometryUpdate,
  ImageCropRect,
  LayerAction,
  LocalImage,
  Point,
  PptxEditorState,
  ShapeKind,
  TableCellPatch,
  TableCellRange,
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
    if (!read().selectedIds.length) return;
    clipboard = read().selectedElements;
    const api = globalThis.navigator?.clipboard;
    if (!api) return;
    const { json, plainText } = serializeClipboardElements(clipboard);
    if (typeof ClipboardItem !== "undefined" && api.write) {
      const items: Record<string, Blob> = {
        "text/plain": new Blob([plainText], { type: "text/plain" }),
      };
      try {
        items[PPTX_CLIPBOARD_MIME] = new Blob([json], { type: PPTX_CLIPBOARD_MIME });
        void api.write([new ClipboardItem(items)]).catch(() => {
          if (plainText) void api.writeText?.(plainText).catch(() => undefined);
        });
        return;
      } catch {
        // 浏览器不支持自定义 MIME 时降级写纯文本。
      }
    }
    if (plainText) void api.writeText?.(plainText).catch(() => undefined);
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
      insertImage(image: LocalImage, options: InsertOptions<Image> = {}, at?: Point) {
        const created = createImage(read().presentation.size, image);
        const positioned = at
          ? { ...created, left: at.x - created.width / 2, top: at.y - created.height / 2 }
          : created;
        insertElements([{ ...positioned, ...options }]);
      },
      replaceImage(uid: string, image: LocalImage, fit: "keep-box" | "keep-ratio" = "keep-box") {
        const slide = read().activeSlide;
        const item = slide ? findElementPath(slide.elements, uid)?.at(-1) : undefined;
        if (!item || item.type !== "image" || item.locked) return;
        const nextProps: Partial<Image> = {
          blob: image.url,
          base64: "",
          rect: undefined,
        };
        if (fit === "keep-ratio" && image.width > 0 && image.height > 0) {
          const ratio = Math.min(item.width / image.width, item.height / image.height);
          const nextW = image.width * ratio;
          const nextH = image.height * ratio;
          nextProps.left = item.left + (item.width - nextW) / 2;
          nextProps.top = item.top + (item.height - nextH) / 2;
          nextProps.width = nextW;
          nextProps.height = nextH;
        }
        updateElementProps(uid, nextProps);
      },
      setImageCrop(uid: string, rect: ImageCropRect | undefined) {
        updateElementProps(uid, { rect });
      },
      insertChart(chartType: EditableChartType = "barChart", options: InsertOptions<Chart> = {}) {
        const { size, themeColors } = read().presentation;
        const { chartType: kind, ...props } = options;
        const chart = createChart(
          size,
          kind && isEditableChartType(kind) ? kind : chartType,
          themeColors,
        );
        insertElements([{ ...chart, ...props }]);
      },
      updateChart(uid: string, patch: ChartPatch) {
        apply({ type: "UPDATE_CHART", uid, patch });
      },
      insertTable(rows = 3, cols = 3, options: InsertOptions<Table> = {}) {
        insertElements([{ ...createTable(read().presentation.size, rows, cols), ...options }]);
      },
      updateTableCell(uid: string, row: number, col: number, patch: TableCellPatch) {
        apply({ type: "UPDATE_TABLE_CELL", uid, row, col, patch });
      },
      insertTableRow(uid: string, index: number) {
        finishTextEdit();
        apply({ type: "INSERT_TABLE_ROW", uid, index });
      },
      deleteTableRow(uid: string, index: number) {
        finishTextEdit();
        apply({ type: "DELETE_TABLE_ROW", uid, index });
      },
      insertTableCol(uid: string, index: number) {
        finishTextEdit();
        apply({ type: "INSERT_TABLE_COL", uid, index });
      },
      deleteTableCol(uid: string, index: number) {
        finishTextEdit();
        apply({ type: "DELETE_TABLE_COL", uid, index });
      },
      resizeTableTrack(uid: string, axis: "row" | "col", index: number, size: number) {
        apply({ type: "RESIZE_TABLE_TRACK", uid, axis, index, size });
      },
      mergeTableCells(uid: string, range: TableCellRange) {
        finishTextEdit();
        apply({ type: "MERGE_TABLE_CELLS", uid, range });
      },
      splitTableCell(uid: string, row: number, col: number) {
        finishTextEdit();
        apply({ type: "SPLIT_TABLE_CELL", uid, row, col });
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
