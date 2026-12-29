import type { Table } from "pptxtojson";
import type { PointerEvent } from "react";
import { getTableColumnPositions, getTableRowPositions } from "../../../utils/tableGeometry.js";

interface ResizeHandlesProps {
  table: Table & { uid: string };
  scale: number;
  onPreviewTrack: (uid: string, axis: "row" | "col", index: number, size: number) => void;
  onCommit: () => void;
}

export function PptxTableResizeHandles({
  table,
  scale,
  onPreviewTrack,
  onCommit,
}: ResizeHandlesProps) {
  const cols = getTableColumnPositions(table);
  const rows = getTableRowPositions(table);

  function startDrag(
    event: PointerEvent<HTMLDivElement>,
    axis: "row" | "col",
    index: number,
    initialSize: number,
  ) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const startCoord = axis === "col" ? event.clientX : event.clientY;
    const handle = event.currentTarget;
    handle.setPointerCapture?.(event.pointerId);

    function onMove(moveEvent: globalThis.PointerEvent) {
      const current = axis === "col" ? moveEvent.clientX : moveEvent.clientY;
      const delta = (current - startCoord) / scale;
      onPreviewTrack(table.uid, axis, index, initialSize + delta);
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      onCommit();
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  return (
    <div
      data-pptx-table-handles={table.uid}
      style={{
        position: "absolute",
        pointerEvents: "none",
        left: table.left * scale,
        top: table.top * scale,
        width: table.width * scale,
        height: table.height * scale,
        zIndex: 12,
      }}
    >
      {cols.slice(1, -1).map((pos, index) => (
        <div
          key={`col-${index}`}
          role="separator"
          aria-orientation="vertical"
          aria-label={`调整第 ${index + 1} 列宽`}
          style={{
            position: "absolute",
            pointerEvents: "auto",
            cursor: "col-resize",
            left: pos * scale - 3,
            top: 0,
            width: 6,
            height: "100%",
          }}
          onPointerDown={(event) =>
            startDrag(event, "col", index, table.colWidths[index] ?? cols[index + 1] - cols[index])
          }
        />
      ))}
      {rows.slice(1, -1).map((pos, index) => (
        <div
          key={`row-${index}`}
          role="separator"
          aria-orientation="horizontal"
          aria-label={`调整第 ${index + 1} 行高`}
          style={{
            position: "absolute",
            pointerEvents: "auto",
            cursor: "row-resize",
            left: 0,
            top: pos * scale - 3,
            width: "100%",
            height: 6,
          }}
          onPointerDown={(event) =>
            startDrag(event, "row", index, table.rowHeights[index] ?? rows[index + 1] - rows[index])
          }
        />
      ))}
    </div>
  );
}
