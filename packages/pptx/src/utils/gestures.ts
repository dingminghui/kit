import type {
  EditableElement,
  GeometryUpdate,
  Point,
  PptxSize,
  Rect,
  ResizeHandle,
  SnapGuides,
} from "../types.js";
import {
  center,
  computeSnapGuides,
  resizeElement,
  rotateVector,
  rotationAngle,
  unionBounds,
} from "./geometry.js";

import type { GroupElement, GroupScope } from "./group.js";
import { canEnter, groupScope } from "./group.js";
import { normalizeColor } from "./htmlToRuns.js";
import { extractPlainText } from "./sanitize.js";
import { hitTableCell } from "./tableGeometry.js";

export type GestureMode = "move" | "rotate" | "marquee" | ResizeHandle;

export interface Gesture {
  pointerId: number;
  parent?: GroupElement;
  start: Point;
  mode: GestureMode;
  items: EditableElement[];
  others: EditableElement[];
  moved: boolean;
  clickId?: string;
}

function edgeDistance(item: EditableElement, point: Point) {
  const mid = center(item);
  const local = rotateVector({ x: point.x - mid.x, y: point.y - mid.y }, -(item.rotate ?? 0));
  return { x: Math.abs(local.x) - item.width / 2, y: Math.abs(local.y) - item.height / 2 };
}

function transparent(color?: string) {
  return !color || color === "none" || normalizeColor(color)?.transparency === 100;
}

function emptyFrame(item: EditableElement) {
  if (item.type !== "text" && item.type !== "shape") return false;
  if (item.borderWidth > 0 && !transparent(item.borderColor)) return false;
  if (item.fill && !(item.type === "shape" && item.strokeOnly)) {
    if (item.fill.type !== "color" || !transparent(item.fill.value)) return false;
  }
  return !extractPlainText(item.content);
}

function* hits(elements: EditableElement[], point: Point, scale: number) {
  const margin = (length: number) => (length * scale < 12 ? 6 : 3) / scale;
  for (let index = elements.length - 1; index >= 0; index--) {
    const item = elements[index];
    if (item.locked) continue;
    const { x, y } = edgeDistance(item, point);
    if (x > margin(item.width) || y > margin(item.height)) continue;
    const fallback = Math.max(x, y) < -3 / scale && emptyFrame(item);
    yield { item, fallback };
  }
}

export function hitTest(elements: EditableElement[], point: Point, scale: number) {
  let frame: EditableElement | undefined;
  for (const { item, fallback } of hits(elements, point, scale)) {
    if (!fallback) return item;
    frame ??= item;
  }
  return frame;
}

type Hit = { scope: GroupScope; item?: EditableElement };

function deepHit(
  elements: EditableElement[],
  scope: GroupScope,
  point: Point,
  scale: number,
): Hit | undefined {
  let frame: Hit | undefined;
  for (const { item, fallback } of hits(scope.items, point, scale)) {
    if (canEnter(item)) {
      const child = deepHit(
        elements,
        groupScope(elements, [...scope.path, item.uid]),
        point,
        scale,
      );
      if (child) return child;
    } else if (!fallback) return { scope, item };
    frame ??= { scope, item };
  }
  return frame;
}

export function resolveHit(
  elements: EditableElement[],
  scope: GroupScope,
  point: Point,
  scale: number,
  deep: boolean,
): Hit {
  if (deep) {
    const hit = deepHit(elements, groupScope(elements, []), point, scale);
    if (hit) return hit;
  }
  let depth = scope.ancestors.length;
  while (depth) {
    const { x, y } = edgeDistance(scope.ancestors[depth - 1], point);
    if (x <= 0 && y <= 0) break;
    depth--;
  }
  const target =
    depth === scope.path.length ? scope : groupScope(elements, scope.path.slice(0, depth));
  return { scope: target, item: hitTest(target.items, point, scale) };
}

export function doubleClickTarget(
  elements: EditableElement[],
  scope: GroupScope,
  point: Point,
  scale: number,
  direct = false,
) {
  const hit = direct
    ? deepHit(elements, groupScope(elements, []), point, scale)
    : { scope, item: hitTest(scope.items, point, scale) };
  const item = hit?.item;
  if (!item) return;
  const { path } = hit.scope;
  if (canEnter(item)) {
    const childPath = [...path, item.uid];
    const child = hitTest(groupScope(elements, childPath).items, point, scale);
    return { path: childPath, ids: child ? [child.uid] : [], editId: null };
  }
  if (item.type === "text" || item.type === "shape")
    return { path, ids: [item.uid], editId: item.uid };
  if (item.type === "table") {
    const cell = hitTableCell(item, point);
    if (cell) {
      return {
        path,
        ids: [item.uid],
        editId: null,
        tableCell: { uid: item.uid, row: cell.row, col: cell.col },
      };
    }
  }
  if (item.type === "image") {
    return { path, ids: [item.uid], editId: null, cropId: item.uid };
  }
}

export function marquee(start: Point, point: Point): Rect {
  return {
    left: Math.min(start.x, point.x),
    top: Math.min(start.y, point.y),
    width: Math.abs(point.x - start.x),
    height: Math.abs(point.y - start.y),
  };
}

export function transformSelection(
  gesture: Gesture,
  point: Point,
  shift: boolean,
  size: PptxSize,
  scale: number,
): { updates: GeometryUpdate[]; guides?: SnapGuides } {
  const { items, mode, start, others } = gesture;
  const delta = { x: point.x - start.x, y: point.y - start.y };
  const [item] = items;
  if (mode === "move") {
    const box = unionBounds(items);
    const guides = computeSnapGuides(
      { ...box, left: box.left + delta.x, top: box.top + delta.y },
      size,
      others,
      scale,
    );
    return {
      guides,
      updates: items.map(({ uid, left, top }) => ({
        uid,
        left: left + (guides.left - box.left),
        top: top + (guides.top - box.top),
      })),
    };
  }
  if (mode === "rotate")
    return { updates: [{ uid: item.uid, rotate: rotationAngle(item, start, point, shift) }] };
  if (mode === "marquee") return { updates: [] };
  const lock = shift || (item.type === "image" && mode.length === 2);
  return { updates: [{ uid: item.uid, ...resizeElement(item, mode, delta, lock) }] };
}
