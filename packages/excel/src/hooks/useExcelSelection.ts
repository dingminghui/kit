import type { KeyboardEvent } from "react";
import { useCallback, useState } from "react";
import type { ExcelViewerProps, Position, Sheet } from "../types.js";
import { columnLabel } from "../utils/format.js";
import { useLatest } from "./useLatest.js";

function resolve(sheet: Sheet, value: Position) {
  const row = Math.max(0, Math.min(sheet.rows.length - 1, Math.trunc(value.row) || 0));
  const col = Math.max(0, Math.min(sheet.columns.length - 1, Math.trunc(value.col) || 0));
  const cell = sheet.rows[row]?.cells.get(col);
  return { row: cell?.row ?? row, col: cell?.col ?? col };
}
export function useExcelSelection(sheet: Sheet, props: ExcelViewerProps) {
  const [local, setLocal] = useState({ row: 0, col: 0 });
  const position = resolve(sheet, props.selectedPosition ?? local);
  const cell = sheet.rows[position.row]?.cells.get(position.col);
  const events = useLatest(props);
  const select = useCallback(
    (target: Position) => {
      if (!sheet.rows.length || !sheet.columns.length) return;
      const position = resolve(sheet, target);
      const { row, col } = position;
      const cell = sheet.rows[row].cells.get(col);
      if (!events.current.selectedPosition) setLocal(position);
      events.current.onSelectionChange?.({
        position,
        cell,
        address: columnLabel(sheet.columns[col].number) + sheet.rows[row].number,
        value: cell?.text ?? "",
        formula: cell?.formula,
      });
    },
    [sheet, events],
  );
  async function copy() {
    const value = cell?.text ?? "";
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(value);
    } else if (!events.current.onCopy) {
      throw new Error("当前环境不支持剪贴板");
    }
    events.current.onCopy?.(value);
  }
  function onKeyDown(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c") {
      event.preventDefault();
      void copy().catch(() => {});
      return;
    }
    let { row, col } = position;
    switch (event.key) {
      case "ArrowLeft":
        col--;
        break;
      case "ArrowRight":
        col += cell?.colSpan ?? 1;
        break;
      case "ArrowUp":
        row--;
        break;
      case "ArrowDown":
        row += cell?.rowSpan ?? 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    if (sheet.rows[row] && sheet.columns[col]) select({ row, col });
  }
  return { position, select, onKeyDown, copy };
}
