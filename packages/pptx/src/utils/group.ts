import type { EditableElement, Geometry, GeometryUpdate, Point } from "../types.js";
import { center, rotateVector } from "./geometry.js";

export type GroupElement = Extract<EditableElement, { type: "group" | "diagram" }>;
type Transform = Geometry & { isFlipH?: boolean; isFlipV?: boolean };

export function isGroup(item: EditableElement): item is GroupElement {
  return item.type === "group" || item.type === "diagram";
}

export function canEnter(item: EditableElement): item is GroupElement {
  return item.type === "group" || (item.type === "diagram" && item.elements.length > 0);
}

export function findElementPath(
  items: EditableElement[],
  uid: string,
): EditableElement[] | undefined {
  for (const item of items) {
    if (item.uid === uid) return [item];
    if (!isGroup(item)) continue;
    const path = findElementPath(item.elements, uid);
    if (path) return [item, ...path];
  }
}

export function findElementById(items: EditableElement[], uid: string) {
  return findElementPath(items, uid)?.at(-1);
}

function flip({ x, y }: Point, parent: Transform) {
  return { x: parent.isFlipH ? -x : x, y: parent.isFlipV ? -y : y };
}

function direction(parent: Transform) {
  return !!parent.isFlipH === !!parent.isFlipV ? 1 : -1;
}

export function localToWorld(point: Point, parent: Transform): Point {
  const origin = center(parent);
  const delta = flip({ x: point.x - parent.width / 2, y: point.y - parent.height / 2 }, parent);
  const offset = rotateVector(delta, parent.rotate ?? 0);
  return { x: origin.x + offset.x, y: origin.y + offset.y };
}

export function worldToLocal(point: Point, parent: Transform): Point {
  const origin = center(parent);
  const delta = rotateVector(
    { x: point.x - origin.x, y: point.y - origin.y },
    -(parent.rotate ?? 0),
  );
  const offset = flip(delta, parent);
  return { x: parent.width / 2 + offset.x, y: parent.height / 2 + offset.y };
}

function angle(degrees: number) {
  return ((degrees % 360) + 360) % 360;
}

export function worldGeometry<T extends Transform>(item: T, parent?: Transform): T {
  if (!parent) return item;
  const mid = localToWorld(center(item), parent);
  // CSS 先翻转再旋转。父级仅翻转一根轴时，子级旋转方向也随之反转。
  return {
    ...item,
    left: mid.x - item.width / 2,
    top: mid.y - item.height / 2,
    rotate: angle((parent.rotate ?? 0) + direction(parent) * (item.rotate ?? 0)),
    isFlipH: !!parent.isFlipH !== !!item.isFlipH,
    isFlipV: !!parent.isFlipV !== !!item.isFlipV,
  };
}

export function localUpdates(
  items: EditableElement[],
  updates: GeometryUpdate[],
  parent?: Transform,
) {
  if (!parent) return updates;
  const byId = new Map(items.map((item) => [item.uid, item]));
  return updates.map((update) => {
    const item = byId.get(update.uid);
    if (!item) return update;
    const result = { ...update };
    if (update.rotate !== undefined)
      result.rotate = angle(direction(parent) * (update.rotate - (parent.rotate ?? 0)));
    if (
      update.left !== undefined ||
      update.top !== undefined ||
      update.width !== undefined ||
      update.height !== undefined
    ) {
      const next = { ...item, ...update };
      const mid = worldToLocal(center(next), parent);
      result.left = mid.x - next.width / 2;
      result.top = mid.y - next.height / 2;
    }
    return result;
  });
}

export function expandGroup(group: GroupElement) {
  return group.elements.map((item) => worldGeometry(item, group));
}

export function groupScope(elements: EditableElement[], path: string[]) {
  const ancestors: GroupElement[] = [];
  let children = elements;
  for (const uid of path) {
    const group = children.find((item) => item.uid === uid);
    if (!group || !canEnter(group)) break;
    ancestors.push(worldGeometry(group, ancestors.at(-1)));
    children = group.elements;
  }
  const parent = ancestors.at(-1);
  return {
    ancestors,
    parent,
    path: ancestors.map((item) => item.uid),
    children,
    items: parent ? expandGroup(parent) : elements,
  };
}

export type GroupScope = ReturnType<typeof groupScope>;
