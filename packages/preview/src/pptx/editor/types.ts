import type { BaseElement, Element, Fill, Group, Slide } from "pptxtojson";
import type { PptxElement, PptxPresentation, PptxSize, PptxSlideData } from "../types.js";

type WithUid<T> = T extends { elements: (infer Child)[] }
  ? Omit<T, "elements"> & {
      uid: string;
      elements: WithUid<Child>[];
      rotate?: number;
      locked?: boolean;
      name?: string;
      role?: string;
    }
  : T & { uid: string; rotate?: number; locked?: boolean; name?: string; role?: string };

export type EditableElement = (
  | WithUid<BaseElement>
  | (Omit<Group, "elements"> & {
      uid: string;
      elements: EditableElement[];
    })
) & { isFlipH?: boolean; isFlipV?: boolean; locked?: boolean; name?: string; role?: string };
export type EditableSlide = Omit<Slide, "elements" | "layoutElements"> & {
  slideId: string;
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
