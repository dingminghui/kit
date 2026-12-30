import type { Geometry, Point, PptxSize, Rect, ResizeHandle, SnapGuides } from "../types.js";

export function toLogicalDelta(delta: Point, scale: number): Point {
  return { x: delta.x / scale, y: delta.y / scale };
}

export function center(rect: Rect): Point {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

export function rotateVector({ x, y }: Point, degrees: number) {
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

export function resizeElement(
  rect: Geometry,
  handle: ResizeHandle,
  delta: Point,
  keepAspectRatio = false,
  min = 16,
): Rect {
  const angle = rect.rotate ?? 0;
  const local = rotateVector(delta, -angle);
  const dx = Number(handle.includes("e")) - Number(handle.includes("w"));
  const dy = Number(handle.includes("s")) - Number(handle.includes("n"));
  let width = Math.max(Math.min(min, rect.width), rect.width + dx * local.x);
  let height = Math.max(Math.min(min, rect.height), rect.height + dy * local.y);
  if (keepAspectRatio && rect.width > 0 && rect.height > 0) {
    const x = dx * rect.width;
    const y = dy * rect.height;
    const factor = Math.max(
      Math.min(1, min / rect.width),
      Math.min(1, min / rect.height),
      1 + (x * local.x + y * local.y) / (x * x + y * y),
    );
    width = rect.width * factor;
    height = rect.height * factor;
  }
  return resizeFromAnchor(rect, [dx, dy], width, height);
}

export function resizeFromAnchor(
  rect: Geometry,
  [dx, dy]: number[],
  width: number,
  height: number,
): Rect {
  // 中心沿局部尺寸变化量移动一半，旋回世界坐标后对边的锚点保持不动。
  const shift = rotateVector(
    { x: (dx * (width - rect.width)) / 2, y: (dy * (height - rect.height)) / 2 },
    rect.rotate ?? 0,
  );
  const origin = center(rect);
  return {
    left: origin.x + shift.x - width / 2,
    top: origin.y + shift.y - height / 2,
    width,
    height,
  };
}

export function translatedPosition(rect: Rect, [x, y]: number[], scale: number) {
  return { left: rect.left + x / scale, top: rect.top + y / scale };
}

export function resizeGroupChild(
  base: Rect,
  event: { width: number; height: number; drag: { beforeTranslate: number[] } },
  scale: number,
): Rect {
  return {
    ...translatedPosition(base, event.drag.beforeTranslate, scale),
    width: event.width / scale,
    height: event.height / scale,
  };
}

export function rotationAngle(rect: Geometry, start: Point, pointer: Point, snap: boolean) {
  const origin = center(rect);
  const angle = (p: Point) => Math.atan2(p.y - origin.y, p.x - origin.x);
  const degrees = (rect.rotate ?? 0) + ((angle(pointer) - angle(start)) * 180) / Math.PI;
  const value = snap ? Math.round(degrees / 15) * 15 : degrees;
  return ((value % 360) + 360) % 360;
}

export function bounds(rect: Geometry): Rect {
  const axis = rotateVector({ x: 1, y: 0 }, rect.rotate ?? 0);
  const width = rect.width * Math.abs(axis.x) + rect.height * Math.abs(axis.y);
  const height = rect.width * Math.abs(axis.y) + rect.height * Math.abs(axis.x);
  const origin = center(rect);
  return { left: origin.x - width / 2, top: origin.y - height / 2, width, height };
}

export function unionBounds(items: Geometry[]): Rect {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const item of items) {
    const rect = bounds(item);
    left = Math.min(left, rect.left);
    top = Math.min(top, rect.top);
    right = Math.max(right, rect.left + rect.width);
    bottom = Math.max(bottom, rect.top + rect.height);
  }
  if (!items.length) return { left: 0, top: 0, width: 0, height: 0 };
  return { left, top, width: right - left, height: bottom - top };
}

export function intersects(area: Rect, item: Geometry) {
  // 在画布轴和元素局部轴上分别检查投影，排除仅碰到旋转外接框空角的情况。
  const a = center(area),
    b = center(item);
  const delta = { x: a.x - b.x, y: a.y - b.y };
  const local = rotateVector(delta, -(item.rotate ?? 0));
  const world = bounds(item);
  const projected = bounds({ ...area, rotate: item.rotate });
  return (
    Math.abs(delta.x) * 2 <= area.width + world.width &&
    Math.abs(delta.y) * 2 <= area.height + world.height &&
    Math.abs(local.x) * 2 <= item.width + projected.width &&
    Math.abs(local.y) * 2 <= item.height + projected.height
  );
}

function snapAxis(start: number, length: number, targets: number[], threshold: number) {
  const points = [start, start + length / 2, start + length];
  let distance = Infinity;
  for (const target of targets) {
    for (const point of points) {
      const gap = target - point;
      if (Math.abs(gap) <= threshold && Math.abs(gap) < Math.abs(distance)) distance = gap;
    }
  }
  if (!Number.isFinite(distance)) return { position: start, lines: [] };
  const lines = targets.filter((target) =>
    points.some((point) => Math.abs(point + distance - target) < 1e-6),
  );
  return { position: start + distance, lines: [...new Set(lines)] };
}

export function computeSnapGuides(
  rect: Rect,
  canvas: PptxSize,
  others: Geometry[],
  scale: number,
): SnapGuides & Pick<Rect, "left" | "top"> {
  const xs = [0, canvas.width / 2, canvas.width];
  const ys = [0, canvas.height / 2, canvas.height];
  for (const item of others) {
    const { left, top, width, height } = bounds(item);
    xs.push(left, left + width / 2, left + width);
    ys.push(top, top + height / 2, top + height);
  }
  const x = snapAxis(rect.left, rect.width, xs, 5 / scale);
  const y = snapAxis(rect.top, rect.height, ys, 5 / scale);
  return { left: x.position, top: y.position, vertical: x.lines, horizontal: y.lines };
}

export function scaleElementsGroup<T extends Geometry & { uid: string }>(
  items: T[],
  beforeBox: Rect,
  afterBox: Rect,
  minSize = 16,
): (Geometry & { uid: string })[] {
  const sx = beforeBox.width > 0 ? afterBox.width / beforeBox.width : 1;
  const sy = beforeBox.height > 0 ? afterBox.height / beforeBox.height : 1;
  return items.map((item) => ({
    uid: item.uid,
    left: afterBox.left + (item.left - beforeBox.left) * sx,
    top: afterBox.top + (item.top - beforeBox.top) * sy,
    width: Math.max(minSize, item.width * sx),
    height: Math.max(minSize, item.height * sy),
    rotate: item.rotate,
  }));
}

export function rotateElementsGroup<T extends Geometry & { uid: string }>(
  items: T[],
  origin: Point,
  deltaDeg: number,
): (Geometry & { uid: string })[] {
  return items.map((item) => {
    const itemCenter = center(item);
    const rotated = rotateVector(
      { x: itemCenter.x - origin.x, y: itemCenter.y - origin.y },
      deltaDeg,
    );
    const nextRotate = ((((item.rotate ?? 0) + deltaDeg) % 360) + 360) % 360;
    return {
      uid: item.uid,
      left: origin.x + rotated.x - item.width / 2,
      top: origin.y + rotated.y - item.height / 2,
      width: item.width,
      height: item.height,
      rotate: nextRotate,
    };
  });
}
