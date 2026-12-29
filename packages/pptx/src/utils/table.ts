import type { Border, Table, TableCell } from "pptxtojson";
import type { PptxSize, TableCellPatch, TableCellRange } from "../types.js";
import { clamp } from "./source.js";

const DEFAULT_BORDER: Border = {
  borderColor: "#cbd5e1",
  borderWidth: 1,
  borderType: "solid",
};

const MIN_COL_WIDTH = 24;
const MIN_ROW_HEIGHT = 18;

export function createEmptyCell(header = false): TableCell {
  return {
    text: header ? '<p><span style="font-size: 13px">表头</span></p>' : "",
    rowSpan: 1,
    colSpan: 1,
    vAlign: "mid",
    fontBold: header,
    fontColor: "#1e293b",
    fillColor: header ? "#f1f5f9" : "#ffffff",
    borders: {
      top: { ...DEFAULT_BORDER },
      bottom: { ...DEFAULT_BORDER },
      left: { ...DEFAULT_BORDER },
      right: { ...DEFAULT_BORDER },
    },
    margins: { t: 4, b: 4, l: 8, r: 8 },
  };
}

export function createTable(size: PptxSize, rows = 3, cols = 3): Table {
  const rowCount = clamp(Math.round(rows), 1, 20);
  const colCount = clamp(Math.round(cols), 1, 12);
  const width = Math.min(540, size.width * 0.72);
  const rowHeight = 36;
  const height = Math.min(rowHeight * rowCount, size.height * 0.75);
  const actualRowHeight = height / rowCount;
  const colWidth = width / colCount;
  return {
    type: "table",
    id: globalThis.crypto.getRandomValues(new Uint32Array(4)).join("-"),
    order: 0,
    left: (size.width - width) / 2,
    top: (size.height - height) / 2,
    width,
    height,
    colWidths: Array.from({ length: colCount }, () => colWidth),
    rowHeights: Array.from({ length: rowCount }, () => actualRowHeight),
    borders: {
      top: { ...DEFAULT_BORDER },
      bottom: { ...DEFAULT_BORDER },
      left: { ...DEFAULT_BORDER },
      right: { ...DEFAULT_BORDER },
    },
    data: Array.from({ length: rowCount }, (_, r) =>
      Array.from({ length: colCount }, () => createEmptyCell(r === 0)),
    ),
  };
}

function cloneTableData(data: TableCell[][]): TableCell[][] {
  return data.map((row) => row.map((cell) => ({ ...cell })));
}

export function resolveCellAnchor(
  table: Table,
  row: number,
  col: number,
): { row: number; col: number } | null {
  const rowCount = table.data.length;
  const colCount = table.data[0]?.length ?? 0;
  if (row < 0 || row >= rowCount || col < 0 || col >= colCount) return null;
  let r = row;
  let c = col;
  while (r > 0 && table.data[r][c]?.vMerge) r--;
  while (c > 0 && table.data[r][c]?.hMerge) c--;
  if (table.data[r][c]?.vMerge || table.data[r][c]?.hMerge) {
    for (let rr = r; rr >= 0; rr--) {
      for (let cc = c; cc >= 0; cc--) {
        const cell = table.data[rr][cc];
        if (!cell || cell.hMerge || cell.vMerge) continue;
        const rSpan = cell.rowSpan ?? 1;
        const cSpan = cell.colSpan ?? 1;
        if (rr <= row && row < rr + rSpan && cc <= col && col < cc + cSpan) {
          return { row: rr, col: cc };
        }
      }
    }
  }
  return { row: r, col: c };
}

export function updateTableCell(
  table: Table,
  row: number,
  col: number,
  patch: TableCellPatch,
): Table {
  const anchor = resolveCellAnchor(table, row, col);
  if (!anchor) return table;
  const current = table.data[anchor.row][anchor.col];
  const entries = Object.entries(patch).filter(([, value]) => value !== undefined);
  if (!entries.length) return table;
  if (entries.every(([key, value]) => Reflect.get(current, key) === value)) return table;
  const data = cloneTableData(table.data);
  data[anchor.row][anchor.col] = { ...current, ...patch };
  return { ...table, data };
}

export function insertTableRow(table: Table, index: number): Table {
  const rowCount = table.data.length;
  const colCount = table.data[0]?.length ?? 0;
  if (!colCount) return table;
  const at = clamp(index, 0, rowCount);
  const data = cloneTableData(table.data);
  const refRow = Math.min(at, rowCount - 1);
  const rowHeight = table.rowHeights[refRow] ?? 32;
  const newRow: TableCell[] = Array.from({ length: colCount }, () => createEmptyCell(false));

  // 如果新行插在纵向合并单元格的中间，需要延续 vMerge 并增加主格 rowSpan。
  if (at > 0 && at < rowCount) {
    for (let c = 0; c < colCount; c++) {
      const below = data[at][c];
      if (!below?.vMerge) continue;
      const anchor = resolveCellAnchor({ ...table, data }, at, c);
      if (anchor && anchor.row < at) {
        newRow[c] = {
          ...createEmptyCell(false),
          vMerge: 1,
          hMerge: below.hMerge,
        };
        if (anchor.col === c) {
          const master = data[anchor.row][anchor.col];
          master.rowSpan = (master.rowSpan ?? 1) + 1;
        }
      }
    }
  }

  data.splice(at, 0, newRow);
  const rowHeights = [...table.rowHeights];
  rowHeights.splice(at, 0, rowHeight);
  return {
    ...table,
    data,
    rowHeights,
    height: table.height + rowHeight,
  };
}

export function deleteTableRow(table: Table, index: number): Table {
  const rowCount = table.data.length;
  if (rowCount <= 1 || index < 0 || index >= rowCount) return table;
  const colCount = table.data[0]?.length ?? 0;
  const data = cloneTableData(table.data);

  for (let c = 0; c < colCount; c++) {
    const cell = data[index][c];
    if (!cell) continue;
    const rSpan = cell.rowSpan ?? 1;
    if (!cell.vMerge && rSpan > 1 && index + 1 < rowCount) {
      // 删除主格所在行时，把主格下移一行并缩减 rowSpan。
      const next = data[index + 1][c];
      data[index + 1][c] = {
        ...cell,
        rowSpan: rSpan - 1,
        vMerge: undefined,
        hMerge: next?.hMerge,
      };
    } else if (cell.vMerge && !cell.hMerge) {
      const anchor = resolveCellAnchor({ ...table, data }, index, c);
      if (anchor && anchor.row < index) {
        const master = data[anchor.row][anchor.col];
        master.rowSpan = Math.max(1, (master.rowSpan ?? 1) - 1);
      }
    }
  }

  data.splice(index, 1);
  const rowHeights = [...table.rowHeights];
  const [removed = 0] = rowHeights.splice(index, 1);
  return {
    ...table,
    data,
    rowHeights,
    height: Math.max(MIN_ROW_HEIGHT, table.height - removed),
  };
}

export function insertTableCol(table: Table, index: number): Table {
  const rowCount = table.data.length;
  const colCount = table.data[0]?.length ?? 0;
  if (!rowCount || !colCount) return table;
  const at = clamp(index, 0, colCount);
  const data = cloneTableData(table.data);

  for (let r = 0; r < rowCount; r++) {
    let cell = createEmptyCell(r === 0);
    if (at > 0 && at < colCount && data[r][at]?.hMerge) {
      const anchor = resolveCellAnchor({ ...table, data }, r, at);
      if (anchor && anchor.col < at) {
        cell = {
          ...createEmptyCell(false),
          hMerge: 1,
          vMerge: data[r][at].vMerge,
        };
        if (anchor.row === r) {
          const master = data[anchor.row][anchor.col];
          master.colSpan = (master.colSpan ?? 1) + 1;
        }
      }
    }
    data[r].splice(at, 0, cell);
  }

  // 按比例压缩现有列宽，为新列腾出空间以保持表格总宽守恒。
  const totalWidth = table.colWidths.reduce((sum, w) => sum + w, 0) || table.width;
  const targetCol = Math.max(MIN_COL_WIDTH, totalWidth / (colCount + 1));
  const scale = (totalWidth - targetCol) / totalWidth;
  const colWidths = table.colWidths.map((w) => w * scale);
  colWidths.splice(at, 0, targetCol);
  return {
    ...table,
    data,
    colWidths,
    width: colWidths.reduce((sum, w) => sum + w, 0),
  };
}

export function deleteTableCol(table: Table, index: number): Table {
  const rowCount = table.data.length;
  const colCount = table.data[0]?.length ?? 0;
  if (colCount <= 1 || index < 0 || index >= colCount) return table;
  const data = cloneTableData(table.data);

  for (let r = 0; r < rowCount; r++) {
    const cell = data[r][index];
    if (!cell) continue;
    const cSpan = cell.colSpan ?? 1;
    if (!cell.hMerge && cSpan > 1 && index + 1 < colCount) {
      const next = data[r][index + 1];
      data[r][index + 1] = {
        ...cell,
        colSpan: cSpan - 1,
        hMerge: undefined,
        vMerge: next?.vMerge,
      };
    } else if (cell.hMerge && !cell.vMerge) {
      const anchor = resolveCellAnchor({ ...table, data }, r, index);
      if (anchor && anchor.col < index) {
        const master = data[anchor.row][anchor.col];
        master.colSpan = Math.max(1, (master.colSpan ?? 1) - 1);
      }
    }
    data[r].splice(index, 1);
  }

  const totalWidth = table.colWidths.reduce((sum, w) => sum + w, 0) || table.width;
  const remaining = table.colWidths.filter((_, i) => i !== index);
  const remainingSum = remaining.reduce((sum, w) => sum + w, 0) || 1;
  const scale = totalWidth / remainingSum;
  const colWidths = remaining.map((w) => w * scale);
  return {
    ...table,
    data,
    colWidths,
    width: colWidths.reduce((sum, w) => sum + w, 0),
  };
}

export function resizeTableTrack(
  table: Table,
  axis: "row" | "col",
  index: number,
  size: number,
): Table {
  if (!Number.isFinite(size)) return table;
  if (axis === "row") {
    if (index < 0 || index >= table.rowHeights.length) return table;
    const nextHeight = Math.max(MIN_ROW_HEIGHT, size);
    if (Math.abs(table.rowHeights[index] - nextHeight) < 0.01) return table;
    const rowHeights = [...table.rowHeights];
    rowHeights[index] = nextHeight;
    return {
      ...table,
      rowHeights,
      height: rowHeights.reduce((sum, h) => sum + h, 0),
    };
  }
  if (index < 0 || index >= table.colWidths.length) return table;
  const nextWidth = Math.max(MIN_COL_WIDTH, size);
  if (Math.abs(table.colWidths[index] - nextWidth) < 0.01) return table;
  const colWidths = [...table.colWidths];
  colWidths[index] = nextWidth;
  return {
    ...table,
    colWidths,
    width: colWidths.reduce((sum, w) => sum + w, 0),
  };
}

export function mergeTableCells(table: Table, range: TableCellRange): Table {
  const rowCount = table.data.length;
  const colCount = table.data[0]?.length ?? 0;
  const r0 = clamp(Math.min(range.startRow, range.endRow), 0, rowCount - 1);
  const r1 = clamp(Math.max(range.startRow, range.endRow), 0, rowCount - 1);
  const c0 = clamp(Math.min(range.startCol, range.endCol), 0, colCount - 1);
  const c1 = clamp(Math.max(range.startCol, range.endCol), 0, colCount - 1);
  if (r0 === r1 && c0 === c1) return table;

  const data = cloneTableData(table.data);
  const texts: string[] = [];
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const cell = data[r][c];
      if (!cell) continue;
      if (cell.text && !(r === r0 && c === c0)) texts.push(cell.text);
      if (r === r0 && c === c0) {
        data[r][c] = {
          ...cell,
          rowSpan: r1 - r0 + 1,
          colSpan: c1 - c0 + 1,
          hMerge: undefined,
          vMerge: undefined,
        };
      } else {
        data[r][c] = {
          ...cell,
          text: "",
          rowSpan: 1,
          colSpan: 1,
          hMerge: c > c0 ? 1 : undefined,
          vMerge: r > r0 ? 1 : undefined,
        };
      }
    }
  }
  if (texts.length) {
    const master = data[r0][c0];
    master.text = [master.text, ...texts].filter(Boolean).join("");
  }
  return { ...table, data };
}

export function splitTableCell(table: Table, row: number, col: number): Table {
  const anchor = resolveCellAnchor(table, row, col);
  if (!anchor) return table;
  const master = table.data[anchor.row][anchor.col];
  const rSpan = master.rowSpan ?? 1;
  const cSpan = master.colSpan ?? 1;
  if (rSpan <= 1 && cSpan <= 1) return table;
  const data = cloneTableData(table.data);
  for (let r = anchor.row; r < anchor.row + rSpan && r < data.length; r++) {
    for (let c = anchor.col; c < anchor.col + cSpan && c < data[r].length; c++) {
      data[r][c] = {
        ...data[r][c],
        rowSpan: 1,
        colSpan: 1,
        hMerge: undefined,
        vMerge: undefined,
      };
    }
  }
  return { ...table, data };
}
