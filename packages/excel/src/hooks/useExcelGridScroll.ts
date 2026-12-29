import { useVirtualizer } from "@tanstack/react-virtual";
import type { RefObject } from "react";
import { useLayoutEffect, useMemo, useRef } from "react";
import { fitFrozen, layoutSheet, reveal, visibleIndices } from "../components/grid/layout.js";
import type { Position, Sheet } from "../types.js";

interface GridScrollOptions {
  sheet: Sheet;
  viewport: RefObject<HTMLDivElement | null>;
  position: Position;
  scale: number;
  wrap: boolean;
}

export function useExcelGridScroll({ sheet, viewport, position, scale, wrap }: GridScrollOptions) {
  const { x, y } = useMemo(() => layoutSheet(sheet, scale, wrap), [sheet, scale, wrap]);
  const getScrollElement = () => viewport.current;

  const rows = useVirtualizer({
    count: sheet.rows.length,
    getScrollElement,
    estimateSize: (i) => y[i + 1] - y[i],
    paddingStart: y[0],
    overscan: 5,
  });

  const columns = useVirtualizer({
    count: sheet.columns.length,
    getScrollElement,
    estimateSize: (i) => x[i + 1] - x[i],
    horizontal: true,
    paddingStart: x[0],
    overscan: 3,
  });

  useLayoutEffect(() => {
    rows.measure();
    columns.measure();
  }, [x, y, rows, columns]);

  // 窗格超过可用区域时保留一部分可滚动空间，防止冻结整张表。
  const frozenRows = fitFrozen(y, sheet.frozenRows, rows.scrollRect?.height);
  const frozenColumns = fitFrozen(x, sheet.frozenColumns, columns.scrollRect?.width);

  const previous = useRef({ position: undefined as Position | undefined, scale });
  useLayoutEffect(() => {
    const node = viewport.current;
    if (!node) return;
    const last = previous.current;
    previous.current = { position, scale };
    // 仅在选中位置变化时定位，避免用户滚动后缩放又跳回原选区。
    if (last.position?.row === position.row && last.position.col === position.col) {
      if (last.scale !== scale) {
        node.scrollTop *= scale / last.scale;
        node.scrollLeft *= scale / last.scale;
      }
      return;
    }
    const { row, col } = position;
    const cell = sheet.rows[row]?.cells.get(col);
    node.scrollTop = reveal(
      y,
      frozenRows,
      row,
      cell?.rowSpan ?? 1,
      node.scrollTop,
      node.clientHeight,
    );
    node.scrollLeft = reveal(
      x,
      frozenColumns,
      col,
      cell?.colSpan ?? 1,
      node.scrollLeft,
      node.clientWidth,
    );
  }, [position, sheet, viewport, x, y, frozenRows, frozenColumns, scale]);

  return {
    x,
    y,
    frozenRows,
    frozenColumns,
    rowIndices: visibleIndices(rows.getVirtualItems(), frozenRows),
    colIndices: visibleIndices(columns.getVirtualItems(), frozenColumns),
  };
}
