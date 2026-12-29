import type { AlignAction, EditableElement, GeometryUpdate } from "../types.js";
import { bounds, unionBounds } from "./geometry.js";

export function alignElements(items: EditableElement[], action: AlignAction): GeometryUpdate[] {
  if (items.length < 2) return [];
  if (action === "distribute-h" || action === "distribute-v") {
    return distributeElements(items, action === "distribute-h" ? "x" : "y");
  }
  const box = unionBounds(items);
  const updates: GeometryUpdate[] = [];
  for (const item of items) {
    const rect = bounds(item);
    let dx = 0;
    let dy = 0;
    if (action === "left") dx = box.left - rect.left;
    else if (action === "center") dx = box.left + box.width / 2 - (rect.left + rect.width / 2);
    else if (action === "right") dx = box.left + box.width - (rect.left + rect.width);
    else if (action === "top") dy = box.top - rect.top;
    else if (action === "middle") dy = box.top + box.height / 2 - (rect.top + rect.height / 2);
    else if (action === "bottom") dy = box.top + box.height - (rect.top + rect.height);
    if (Math.abs(dx) > 1e-6 || Math.abs(dy) > 1e-6) {
      updates.push({ uid: item.uid, left: item.left + dx, top: item.top + dy });
    }
  }
  return updates;
}

function distributeElements(items: EditableElement[], axis: "x" | "y"): GeometryUpdate[] {
  if (items.length < 3) return [];
  const entries = items
    .map((item) => {
      const rect = bounds(item);
      const start = axis === "x" ? rect.left : rect.top;
      const span = axis === "x" ? rect.width : rect.height;
      return { item, start, span };
    })
    .sort((a, b) => a.start - b.start);
  const first = entries[0];
  const last = entries[entries.length - 1];
  const totalSpan = entries.reduce((sum, entry) => sum + entry.span, 0);
  const totalExtent = last.start + last.span - first.start;
  const gap = (totalExtent - totalSpan) / (entries.length - 1);
  let cursor = first.start;
  const updates: GeometryUpdate[] = [];
  for (const entry of entries) {
    const delta = cursor - entry.start;
    if (Math.abs(delta) > 1e-6) {
      updates.push(
        axis === "x"
          ? { uid: entry.item.uid, left: entry.item.left + delta }
          : { uid: entry.item.uid, top: entry.item.top + delta },
      );
    }
    cursor += entry.span + gap;
  }
  return updates;
}
