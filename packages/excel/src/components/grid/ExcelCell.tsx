import type { CSSProperties } from "react";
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
  const line = gridLines ? "var(--excel-grid-line, 1px solid #d4d4d8)" : undefined;
  const content =
    cell?.runs?.map((run, index) => (
      <span key={index} style={scaled(run.style)}>
        {run.text}
      </span>
    )) ?? cell?.text;
  return (
    <div
      role="gridcell"
      tabIndex={selected ? 0 : -1}
      aria-rowindex={row + 1}
      aria-colindex={col + 1}
      aria-rowspan={cell?.rowSpan}
      aria-colspan={cell?.colSpan}
      aria-selected={selected}
      onClick={() => onSelect({ row, col })}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect({ row, col });
        }
      }}
      data-row={row}
      data-col={col}
      data-selected={selected}
      data-match={hit}
      data-active={active}
      style={{
        position: "absolute",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        overflow: "hidden",
        boxSizing: "border-box",
        outline: selected ? "2px solid var(--excel-selection, currentColor)" : undefined,
        outlineOffset: -2,
        ...scaled(cell?.style),
        ...bounds,
        backgroundColor: cell?.style?.backgroundColor ?? "var(--excel-background, Canvas)",
        borderRight: cell?.style?.borderRight ?? line,
        borderBottom: cell?.style?.borderBottom ?? line,
        paddingInline: 4 * scale,
        whiteSpace: wrap ? "pre-wrap" : (cell?.style?.whiteSpace ?? "pre"),
      }}
    >
      <div style={{ overflow: "hidden", overflowWrap: "anywhere" }}>
        {cell?.href ? (
          <a href={cell.href} target="_blank" rel="noopener noreferrer">
            {content}
          </a>
        ) : (
          content
        )}
      </div>
      {hit && (
        <span
          aria-hidden
          style={{
            position: "absolute",
            pointerEvents: "none",
            inset: 0,
            background: "var(--excel-match, Highlight)",
            opacity: active ? 0.4 : 0.2,
          }}
        />
      )}
    </div>
  );
}
