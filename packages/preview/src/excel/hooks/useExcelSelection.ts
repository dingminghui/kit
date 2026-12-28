import type { KeyboardEvent } from "react";
import { useEffect, useRef, useState } from "react";
import type { Position, Sheet } from "../types.js";
import { copyText } from "../utils/actions.js";

export function useExcelSelection(sheet: Sheet) {
  const [position, setPosition] = useState<Position>({ row: 0, col: 0 });
  const [message, setMessage] = useState("");
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const cell = sheet.rows[position.row]?.cells.get(position.col);
  async function copy(text: string) {
    const result = await copyText(text);
    setMessage(result);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(""), 2000);
  }
  function select({ row, col }: Position) {
    const target = sheet.rows[row]?.cells.get(col);
    setPosition({ row: target?.row ?? row, col: target?.col ?? col });
  }
  function onKeyDown(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c") {
      event.preventDefault();
      void copy(cell?.text ?? "");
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
  return { position, cell, select, onKeyDown, copy, message };
}
