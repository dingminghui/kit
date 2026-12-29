import type { Sheet } from "../../types.js";

function offsets(sizes: number[], start: number, scale: number) {
  const result = [start];
  for (const size of sizes) result.push(result[result.length - 1] + size * scale);
  return result;
}

export function layoutSheet(sheet: Sheet, scale: number, wrap: boolean) {
  const x = offsets(
    sheet.columns.map((col) => col.width),
    52,
    scale,
  );
  const heights = sheet.rows.map((row) => row.height);
  sheet.rows.forEach((row, index) => {
    row.cells.forEach((cell, col) => {
      if (cell.row !== index || cell.col !== col || cell.rowSpan > 1 || !cell.text) return;
      const shouldWrap = wrap || cell.style?.whiteSpace === "pre-wrap";
      if (!shouldWrap && !cell.text.includes("\n")) return;
      const size = Number(cell.style?.fontSize ?? 14);
      const width = Math.max(1, (x[col + cell.colSpan] - x[col]) / scale - 8);
      let lines = 0;
      for (const line of cell.text.split(/\r\n?|\n/)) {
        const units = line.replace(/[\u0100-\uffff]/g, "xx").length;
        lines += shouldWrap ? Math.max(1, Math.ceil((units * size * 0.58) / width)) : 1;
      }
      heights[index] = Math.max(heights[index], Math.min(500, Math.ceil(size * 1.3 * lines) + 4));
    });
  });
  return { x, y: offsets(heights, 28, scale) };
}

export function fitFrozen(offsets: number[], count: number, viewport = 0) {
  let visible = 0;
  while (visible < count && offsets[visible + 1] <= viewport - offsets[0]) visible++;
  return visible;
}

export function visibleIndices(items: { index: number }[], frozen: number) {
  const result = Array.from({ length: frozen }, (_, i) => i);
  for (const { index } of items) if (index >= frozen) result.push(index);
  return result;
}

export function reveal(
  offsets: number[],
  frozen: number,
  index: number,
  span: number,
  scroll: number,
  viewport: number,
) {
  if (index < frozen || !viewport || index >= offsets.length - 1) return scroll;
  const start = offsets[index] - offsets[frozen];
  const end = offsets[index + span] - viewport;
  if (start < scroll) return start;
  if (end > scroll) return Math.min(start, end);
  return scroll;
}
