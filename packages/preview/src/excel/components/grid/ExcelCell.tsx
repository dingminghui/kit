import type { CSSProperties } from "react";
import { cn } from "../../../utils/cn.js";
import type { Cell, Position } from "../../types.js";

interface CellProps extends Position {
  scale: number;
  cell?: Cell;
  bounds: CSSProperties;
  gridLines: boolean;
  selected: boolean;
  hit: boolean;
  active: boolean;
  wrap: boolean;
  onSelect: (position: Position) => void;
}

export function ExcelCell({
  scale,
  cell,
  row,
  col,
  bounds,
  gridLines,
  selected,
  hit,
  active,
  wrap,
  onSelect,
}: CellProps) {
  function scaled(style?: CSSProperties) {
    if (typeof style?.fontSize !== "number") return style;
    return { ...style, fontSize: style.fontSize * scale };
  }
  const content =
    cell?.runs?.map((run, index) => (
      <span key={index} style={scaled(run.style)}>
        {run.text}
      </span>
    )) ?? cell?.text;
  return (
    <div
      role="gridcell"
      aria-rowindex={row + 1}
      aria-colindex={col + 1}
      aria-rowspan={cell?.rowSpan}
      aria-colspan={cell?.colSpan}
      aria-selected={selected}
      onClick={() => onSelect({ row, col })}
      className={cn(
        "absolute flex cursor-cell flex-col justify-center overflow-hidden bg-background px-1 leading-tight whitespace-pre",
        gridLines && "border-r border-b border-border",
        selected && "z-10 outline-2 -outline-offset-2 outline-primary",
      )}
      style={{
        ...scaled(cell?.style),
        ...bounds,
        paddingInline: 4 * scale,
        whiteSpace: wrap ? "pre-wrap" : cell?.style?.whiteSpace,
      }}
    >
      <div className="overflow-hidden [overflow-wrap:anywhere]">
        {cell?.href ? (
          <a
            href={cell.href}
            target="_blank"
            rel="noopener noreferrer"
            className={cn("underline", !cell.style?.color && "text-primary")}
          >
            {content}
          </a>
        ) : (
          content
        )}
      </div>
      {(hit || selected) && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 bg-primary/10",
            hit && "bg-primary/20",
            active && "bg-primary/35 ring-2 ring-primary ring-inset",
          )}
        />
      )}
    </div>
  );
}
