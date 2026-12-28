import type { KeyboardEventHandler, RefObject } from "react";
import { useExcelGridScroll } from "../../hooks/useExcelGridScroll.js";
import type { Cell, Position, Sheet } from "../../types.js";
import { ExcelCell } from "./ExcelCell.js";
import { ExcelColumnHeader, ExcelRowHeader } from "./ExcelGridHeaders.js";
import { ExcelGridPane, PANE_LAYER_CLASSES, type GridPaneBucket } from "./ExcelGridPane.js";

interface GridProps {
  sheet: Sheet;
  viewport: RefObject<HTMLDivElement | null>;
  position: Position;
  onSelect: (position: Position) => void;
  onKeyDown: KeyboardEventHandler;
  scale: number;
  gridLines: boolean;
  wrap: boolean;
  hits: Set<Cell>;
  active?: Cell;
}

export function ExcelGrid({
  sheet,
  viewport,
  position,
  onSelect,
  onKeyDown,
  scale,
  gridLines,
  wrap,
  hits,
  active,
}: GridProps) {
  const { x, y, frozenRows, frozenColumns, rowIndices, colIndices } = useExcelGridScroll({
    sheet,
    viewport,
    position,
    scale,
    wrap,
  });

  const panes: GridPaneBucket[] = PANE_LAYER_CLASSES.map(() => ({
    cells: [],
    images: [],
    headers: [],
  }));

  function pane(row: number, col: number) {
    return panes[Number(col < frozenColumns) + Number(row < frozenRows) * 2];
  }

  const rendered = new Set<Cell>();
  for (const r of rowIndices) {
    pane(r, -1).headers.push(
      <ExcelRowHeader
        key={"r" + r}
        number={sheet.rows[r].number}
        active={position.row === r}
        top={y[r]}
        width={x[0]}
        height={y[r + 1] - y[r]}
      />,
    );
    for (const c of colIndices) {
      const cell = sheet.rows[r].cells.get(c);
      // 从覆盖格回溯主格，即使起始行列在虚拟窗口之外也按完整跨度绘制一次。
      if (cell && rendered.has(cell)) continue;
      if (cell) rendered.add(cell);
      const row = cell?.row ?? r;
      const col = cell?.col ?? c;
      const bounds = {
        top: y[row],
        left: x[col],
        height: y[row + (cell?.rowSpan ?? 1)] - y[row],
        width: x[col + (cell?.colSpan ?? 1)] - x[col],
      };
      pane(row, col).cells.push(
        <ExcelCell
          key={row + "-" + col}
          row={row}
          col={col}
          bounds={bounds}
          cell={cell}
          selected={position.row === row && position.col === col}
          hit={!!cell && hits.has(cell)}
          active={!!cell && cell === active}
          gridLines={gridLines}
          wrap={wrap}
          onSelect={onSelect}
          scale={scale}
        />,
      );
    }
  }

  for (const col of colIndices) {
    pane(-1, col).headers.push(
      <ExcelColumnHeader
        key={"c" + col}
        number={sheet.columns[col].number}
        active={position.col === col}
        left={x[col]}
        width={x[col + 1] - x[col]}
        height={y[0]}
      />,
    );
  }

  for (const image of sheet.images) pane(image.start.row, image.start.col).images.push(image);

  return (
    <div
      ref={viewport}
      role="grid"
      aria-label={sheet.name}
      aria-rowcount={sheet.rows.length}
      aria-colcount={sheet.columns.length}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onClick={(event) => event.currentTarget.focus({ preventScroll: true })}
      className="relative isolate min-h-0 flex-1 overflow-auto bg-muted/30 outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <div
        className="relative min-h-full min-w-full"
        style={{ width: x[x.length - 1], height: y[y.length - 1], fontSize: 14 * scale }}
      >
        {panes.map((bucket, index) => (
          <ExcelGridPane key={index} index={index} bucket={bucket} x={x} y={y} scale={scale} />
        ))}
        {(!sheet.rows.length || !sheet.columns.length) && (
          <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
            此工作表暂无内容
          </div>
        )}
      </div>
    </div>
  );
}
