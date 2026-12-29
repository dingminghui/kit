import type { Worksheet, Cell as XCell } from "exceljs";
import ExcelJS from "exceljs";
import type { Cell, Column, Row, Sheet, Workbook } from "../types.js";
import { hasXlsxCellContent, readXlsxCell } from "./xlsxCell.js";
import { extractSheetImages, measureImageBounds } from "./xlsxImages.js";

function parseSheet(sheet: Worksheet, urls: Map<number, string>): Sheet {
  const sourceRows = sheet.findRows(1, sheet.rowCount) ?? [];
  const pictures = sheet.getImages();
  const imageBounds = measureImageBounds(pictures);
  let bottom = imageBounds.bottom;
  let right = imageBounds.right;

  // 只遍历已实例化的行，不按整列样式或工作表声明的维度分配网格。
  sourceRows.forEach((row) => {
    for (let i = row.cellCount; i > 0; i--) {
      const cell = row.findCell(i);
      if (!cell || !hasXlsxCellContent(cell)) continue;
      bottom = Math.max(bottom, row.number);
      right = Math.max(right, i);
      break;
    }
  });

  const rows: Row[] = [];
  const columns: Column[] = [];
  const rowIndex: number[] = [];
  const colIndex: number[] = [];
  const view = sheet.views?.find((item) => item.state === "frozen");
  const { xSplit = 0, ySplit = 0 } = view?.state === "frozen" ? view : {};
  const date1904 = !!sheet.workbook.properties.date1904;
  const masters = new Map<XCell, Cell>();

  for (let i = 0; i < right; i++) {
    colIndex.push(columns.length);
    const column = sheet.columns?.[i];
    if (column?.hidden) continue;
    const width = column?.width ?? sheet.properties.defaultColWidth ?? 10;
    columns.push({ number: i + 1, width: Math.max(12, Math.round(width * 7 + 5)) });
  }
  colIndex.push(columns.length);

  for (let i = 0; i < bottom; i++) {
    rowIndex.push(rows.length);
    const source = sourceRows[i];
    if (source?.hidden) continue;
    const height = ((source?.height ?? sheet.properties.defaultRowHeight ?? 15) * 4) / 3;
    const row: Row = { number: i + 1, height: Math.max(12, Math.round(height)), cells: new Map() };
    for (let j = 0; j < (source?.cellCount ?? 0); j++) {
      if (colIndex[j] === colIndex[j + 1]) continue;
      const current = source.findCell(j + 1);
      if (!current || !hasXlsxCellContent(current)) continue;
      const master = current.master;
      const col = colIndex[j];
      let cell = masters.get(master);
      if (!cell) {
        cell = readXlsxCell(master, rows.length, col, date1904);
        if (master.isMerged) masters.set(master, cell);
      }
      // 覆盖格与主格共享对象，隐藏行列压缩后以第一个可见位置为原点。
      cell.rowSpan = rows.length - cell.row + 1;
      cell.colSpan = col - cell.col + 1;
      row.cells.set(col, cell);
    }
    rows.push(row);
  }
  rowIndex.push(rows.length);

  return {
    name: sheet.name,
    rows,
    columns,
    images: extractSheetImages(sheet, pictures, rowIndex, colIndex, urls),
    frozenRows: rows.filter((row) => row.number <= ySplit).length,
    frozenColumns: columns.filter((col) => col.number <= xSplit).length,
  };
}

export async function parseXlsx(buffer: ArrayBuffer): Promise<Workbook> {
  const engine = (ExcelJS as typeof ExcelJS & { default?: typeof ExcelJS }).default ?? ExcelJS;
  const book = new engine.Workbook();
  // ExcelJS 4.4 会因部分表格的筛选列数不一致而中断加载。预览只需工作表数据，
  // 在当前实例同时跳过表定义及其引用，不影响其他工作簿或原始下载文件。
  const reader = book.xlsx as typeof book.xlsx & { _processTableEntry?: () => Promise<void> };
  if (reader._processTableEntry) reader._processTableEntry = async () => {};
  const urls = new Map<number, string>();
  function revoke() {
    urls.forEach((url) => URL.revokeObjectURL(url));
    urls.clear();
  }
  try {
    await reader.load(buffer, { ignoreNodes: ["tableParts"] });
    const visible = book.worksheets.filter(
      (sheet) => sheet.state !== "hidden" && sheet.state !== "veryHidden",
    );
    const sheets = (visible.length ? visible : book.worksheets).map((sheet) =>
      parseSheet(sheet, urls),
    );
    if (!sheets.length) throw new Error("未找到工作表");
    return { format: "xlsx", sheets, revoke };
  } catch (cause) {
    revoke();
    throw new Error("无法解析工作簿，请确认文件为有效且未加密的 .xlsx 文件", { cause });
  }
}
