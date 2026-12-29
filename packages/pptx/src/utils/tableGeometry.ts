import type { Table } from "pptxtojson";
import type { Point, Rect } from "../types.js";
import { resolveCellAnchor } from "./table.js";

function trackSizes(tracks: number[], total: number, count: number): number[] {
  if (!count) return [];
  const raw = tracks.length === count ? tracks : Array.from({ length: count }, () => total / count);
  const sum = raw.reduce((acc, value) => acc + value, 0);
  if (!sum || !total) return raw;
  const ratio = total / sum;
  return raw.map((value) => value * ratio);
}

export function getTableColumnPositions(table: Table): number[] {
  const count = table.data[0]?.length ?? 0;
  const widths = trackSizes(table.colWidths, table.width, count);
  const positions = [0];
  let acc = 0;
  for (const width of widths) {
    acc += width;
    positions.push(acc);
  }
  return positions;
}

export function getTableRowPositions(table: Table): number[] {
  const count = table.data.length;
  const heights = trackSizes(table.rowHeights, table.height, count);
  const positions = [0];
  let acc = 0;
  for (const height of heights) {
    acc += height;
    positions.push(acc);
  }
  return positions;
}

export function getTableCellRect(table: Table, row: number, col: number): Rect | null {
  const anchor = resolveCellAnchor(table, row, col);
  if (!anchor) return null;
  const cell = table.data[anchor.row][anchor.col];
  const cols = getTableColumnPositions(table);
  const rows = getTableRowPositions(table);
  const rSpan = cell.rowSpan ?? 1;
  const cSpan = cell.colSpan ?? 1;
  const endRow = Math.min(anchor.row + rSpan, rows.length - 1);
  const endCol = Math.min(anchor.col + cSpan, cols.length - 1);
  const left = cols[anchor.col] ?? 0;
  const top = rows[anchor.row] ?? 0;
  return {
    left,
    top,
    width: Math.max(1, (cols[endCol] ?? left) - left),
    height: Math.max(1, (rows[endRow] ?? top) - top),
  };
}

export function hitTableCell(table: Table, point: Point): { row: number; col: number } | null {
  const localX = point.x - table.left;
  const localY = point.y - table.top;
  if (localX < 0 || localY < 0 || localX > table.width || localY > table.height) return null;
  const cols = getTableColumnPositions(table);
  const rows = getTableRowPositions(table);
  let col = cols.length - 2;
  for (let i = 0; i < cols.length - 1; i++) {
    if (localX <= cols[i + 1]) {
      col = i;
      break;
    }
  }
  let row = rows.length - 2;
  for (let i = 0; i < rows.length - 1; i++) {
    if (localY <= rows[i + 1]) {
      row = i;
      break;
    }
  }
  return resolveCellAnchor(table, row, col);
}

export function nextTableCell(
  table: Table,
  row: number,
  col: number,
  direction: 1 | -1,
): { row: number; col: number } | null {
  const cells: { row: number; col: number }[] = [];
  for (let r = 0; r < table.data.length; r++) {
    for (let c = 0; c < table.data[r].length; c++) {
      const cell = table.data[r][c];
      if (!cell || cell.hMerge || cell.vMerge) continue;
      cells.push({ row: r, col: c });
    }
  }
  if (!cells.length) return null;
  const current = cells.findIndex((item) => item.row === row && item.col === col);
  if (current < 0) return cells[0];
  const next = (current + direction + cells.length) % cells.length;
  return cells[next];
}
