import type { Cell as XCell } from "exceljs";
import type { Cell } from "../types.js";
import { formatValue } from "./format.js";
import { cellStyle, fontStyle } from "./style.js";

function safeLink(link: string) {
  try {
    const url = new URL(link);
    if (["http:", "https:", "mailto:"].includes(url.protocol)) return url.href;
  } catch {
    // 工作簿内部引用和无效链接只显示文本。
  }
}

export function hasXlsxCellContent(cell: XCell) {
  return cell.isMerged || cell.value != null || Object.keys(cell.style).length > 0;
}

export function readXlsxCell(source: XCell, row: number, col: number, date1904: boolean): Cell {
  const value = source.value;
  const cell: Cell = { row, col, rowSpan: 1, colSpan: 1, text: "" };
  let display: unknown = value;
  if (value && typeof value === "object") {
    if ("richText" in value) {
      cell.runs = value.richText.map((run) => ({ text: run.text, style: fontStyle(run.font) }));
      display = cell.runs.map((run) => run.text).join("");
    } else if ("hyperlink" in value) {
      cell.href = safeLink(value.hyperlink);
      display = value.text;
    } else if ("formula" in value || "sharedFormula" in value) {
      const formula = source.formula;
      if (formula) cell.formula = "=" + formula;
      // ExcelJS 的 value 会丢弃 0 和 false，直接从 result 读取缓存。
      display = source.result ?? cell.formula;
    }
  }
  cell.text = formatValue(display, source.numFmt, date1904);
  cell.style = cellStyle(source.style, typeof display === "number" || display instanceof Date);
  return cell;
}
