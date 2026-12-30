import type { Editor } from "@tiptap/react";
import type { BaseElement, Element, Fill, Group, Slide } from "pptxtojson";
import type {
  PptxElement,
  PptxExportResult,
  PptxExportWarning,
  PptxPresentation,
  PptxSize,
  PptxSlideData,
  PptxSourceReport,
} from "../types.js";
import type { ChartElement, ChartPatch } from "../utils/chartEdit.js";
import type { AssetRegistry } from "../utils/normalize.js";
import type { createEditorRuntime } from "./runtime.js";

type WithUid<T> = T extends { elements: (infer Child)[] }
  ? Omit<T, "elements"> & {
      uid: string;
      elements: WithUid<Child>[];
      rotate?: number;
      locked?: boolean;
      name?: string;
      role?: string;
      rawOoxml?: string;
    }
  : T & {
      uid: string;
      rotate?: number;
      locked?: boolean;
      name?: string;
      role?: string;
      rawOoxml?: string;
    };

export type EditableElement = (
  | WithUid<Exclude<BaseElement, { type: "chart" }> | ChartElement>
  | (Omit<Group, "elements"> & {
      uid: string;
      elements: EditableElement[];
    })
) & {
  isFlipH?: boolean;
  isFlipV?: boolean;
  locked?: boolean;
  name?: string;
  role?: string;
  rawOoxml?: string;
};
export type EditableSlide = Omit<Slide, "elements" | "layoutElements"> & {
  slideId: string;
  sourceSlideNumber?: number;
  layoutElements: EditableElement[];
  elements: EditableElement[];
};
export type EditablePresentation = Omit<PptxPresentation, "slides"> & {
  slides: EditableSlide[];
};

export interface AssetRecord {
  id: string;
  url: string;
  blob?: Blob;
  mime?: string;
}

export interface Point {
  x: number;
  y: number;
}
export interface Rect extends PptxSize {
  left: number;
  top: number;
}
export interface Geometry extends Rect {
  rotate?: number;
}
export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";
export interface SnapGuides {
  vertical: number[];
  horizontal: number[];
}

export type GeometryUpdate = Partial<Geometry> & { uid: string };
export type LayerAction = "front" | "back" | "forward" | "backward";
export type AlignAction =
  "left" | "center" | "right" | "top" | "middle" | "bottom" | "distribute-h" | "distribute-v";

export interface ImageCropRect {
  l: number;
  t: number;
  r: number;
  b: number;
}

export interface ImageCropUpdate extends Rect {
  rect: ImageCropRect;
}

export interface TableCellPatch {
  text?: string;
  fillColor?: string;
  fontColor?: string;
  fontBold?: boolean;
  vAlign?: string;
}

export interface TableCellCoord {
  uid: string;
  row: number;
  col: number;
}

export interface TableCellRange {
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
}

type EditableProps<T> = T extends Element
  ? Partial<Omit<T, "type" | "order" | "elements" | "id">> & { locked?: boolean; name?: string }
  : never;

export type EditorCommand =
  | { type: "ADD_SLIDE"; slide: PptxSlideData; index?: number }
  | ({ slideId: string } & (
      | { type: "DELETE_SLIDE" | "DUPLICATE_SLIDE" }
      | { type: "REPLACE_SLIDE"; slide: PptxSlideData }
      | { type: "REORDER_SLIDE"; index: number }
      | { type: "UPDATE_SLIDE_FILL"; fill: Fill }
      | { type: "UPDATE_SLIDE_NOTE"; note: string }
      | { type: "INSERT_ELEMENTS"; elements: PptxElement[] }
      | { type: "GROUP_ELEMENTS"; ids: string[]; groupUid?: string }
      | { type: "UNGROUP_ELEMENTS"; slideId: string; ids: string[] }
      | { type: "DELETE_ELEMENTS"; ids: string[] }
      | { type: "UPDATE_ELEMENTS_GEOMETRY"; updates: GeometryUpdate[] }
      | { type: "UPDATE_ELEMENT_PROPS"; uid: string; props: EditableProps<Element> }
      | { type: "SET_ELEMENT_LOCKED"; uid: string; locked: boolean }
      | { type: "REORDER_ZINDEX"; ids: string[]; action: LayerAction }
      | { type: "REORDER_ELEMENT"; uid: string; index: number }
      | { type: "UPDATE_CHART"; uid: string; patch: ChartPatch }
      | { type: "UPDATE_TABLE_CELL"; uid: string; row: number; col: number; patch: TableCellPatch }
      | { type: "INSERT_TABLE_ROW"; uid: string; index: number }
      | { type: "DELETE_TABLE_ROW"; uid: string; index: number }
      | { type: "INSERT_TABLE_COL"; uid: string; index: number }
      | { type: "DELETE_TABLE_COL"; uid: string; index: number }
      | {
          type: "RESIZE_TABLE_TRACK";
          uid: string;
          axis: "row" | "col";
          index: number;
          size: number;
        }
      | { type: "MERGE_TABLE_CELLS"; uid: string; range: TableCellRange }
      | { type: "SPLIT_TABLE_CELL"; uid: string; row: number; col: number }
    ));

export interface EditorSnapshot {
  version: number;
  presentation: EditablePresentation;
}

export interface EditorState extends EditorSnapshot {
  past: EditorSnapshot[];
  future: EditorSnapshot[];
  savedVersion: number;
  nextVersion: number;
  baseline: EditorSnapshot | null;
}

export type EditorAction =
  | { type: "preview"; command: EditorCommand }
  | { type: "commit"; command?: EditorCommand }
  | { type: "undo" | "redo" | "cancel" }
  | { type: "save"; version?: number };

export type TextElement = Extract<EditableElement, { type: "text" | "shape" }>;
export type ElementPropsPatch = Extract<EditorCommand, { type: "UPDATE_ELEMENT_PROPS" }>["props"];
export type ShapeKind = "rect" | "roundRect" | "ellipse" | "triangle" | "rightArrow";
export interface LocalImage extends PptxSize {
  url: string;
}

export type AttachTextEditor = (editor: Editor, uid: string) => (() => void) | undefined;
export interface PptxTextFormatState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  subscript: boolean;
  superscript: boolean;
  color: string | null;
  highlight: string | null;
  fontSize: number;
  fontFamily: string;
  align: string;
  list: "bullet" | "ordered" | null;
  lineHeight: number | null;
  letterSpacing: number | null;
  link: string | null;
}

export interface PptxHistoryInfo {
  version: number;
  savedVersion: number;
  canUndo: boolean;
  canRedo: boolean;
}
export type PptxChangeSource = "user" | "undo" | "redo" | "stream" | "replace" | "external";
export interface UsePptxEditorOptions {
  initialPresentation?: PptxPresentation;
  presentation?: PptxPresentation;
  assets?: AssetRegistry;
  /** 原始 .pptx 的特性检测报告，用于在全量导出前后明确提示将被丢弃或扁平化的特性。 */
  sourceReport?: PptxSourceReport;
  /** 编辑器中的所有页索引均从 0 开始。 */
  defaultSlideIndex?: number;
  slideIndex?: number;
  fileName?: string;
  keepTextEditSelector?: string;
  onPresentationChange?: (
    presentation: EditablePresentation,
    meta: { version: number; isDirty: boolean; source: PptxChangeSource },
  ) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onHistoryChange?: (info: PptxHistoryInfo) => void;
  onSlideChange?: (index: number, slideId: string | undefined) => void;
  onSelectionChange?: (selectedIds: string[], selectedElements: EditableElement[]) => void;
  onGroupPathChange?: (groupPath: string[]) => void;
  onTextEditStart?: (elementId: string) => void;
  onTextEditEnd?: (elementId: string) => void;
  onTextFormatChange?: (format: PptxTextFormatState | null) => void;
  onCommand?: (command: EditorCommand) => void;
  onTransformStart?: (ids: string[]) => void;
  onTransformEnd?: (ids: string[]) => void;
  onExportSuccess?: (result: PptxExportResult & { fileName: string }) => void;
  onExportError?: (error: Error) => void;
}
export interface PptxEditorState extends PptxHistoryInfo {
  presentation: EditablePresentation;
  activeSlideIndex: number;
  activeSlideId: string | undefined;
  activeSlide: EditableSlide | undefined;
  numSlides: number;
  isDirty: boolean;
  isPreviewing: boolean;
  isExporting: boolean;
  pendingExportWarnings: PptxExportWarning[];
  selectedIds: string[];
  selectedElements: EditableElement[];
  activeGroupPath: string[];
  activeGroup: EditableElement | undefined;
  scopeElements: EditableElement[];
  editingElementId: string | null;
  editingCell: TableCellCoord | null;
  cropElementId: string | null;
  textFormat: PptxTextFormatState | null;
  activeTextEditor: Editor | null;
}
export type PptxEditorController = PptxEditorState &
  ReturnType<typeof createEditorRuntime>["commands"];
