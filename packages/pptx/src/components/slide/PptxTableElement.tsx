import type { Border, Table, TableCell } from "pptxtojson";
import type { CSSProperties } from "react";
import { sanitizeHtml } from "../../utils/sanitize.js";

function border(edge?: Border) {
  if (edge) return `${edge.borderWidth}px ${edge.borderType} ${edge.borderColor}`;
}

function borders(edges: Table["borders"]) {
  return {
    borderTop: border(edges.top),
    borderBottom: border(edges.bottom),
    borderLeft: border(edges.left),
    borderRight: border(edges.right),
  };
}

function cellStyle(cell: TableCell): CSSProperties {
  const { margins } = cell;
  const align: Record<string, string> = { up: "top", mid: "middle", down: "bottom" };
  return {
    ...borders(cell.borders),
    verticalAlign: align[cell.vAlign],
    paddingLeft: margins?.l ?? 7.2,
    paddingRight: margins?.r ?? 7.2,
    paddingTop: margins?.t ?? 3.6,
    paddingBottom: margins?.b ?? 3.6,
    color: cell.fontColor,
    backgroundColor: cell.fillColor,
    fontWeight: cell.fontBold ? "bold" : undefined,
  };
}

export function PptxTableElement({
  element,
  editingCellKey,
}: {
  element: Table;
  editingCellKey?: string | null;
}) {
  return (
    <table
      style={{
        width: "100%",
        minHeight: "100%",
        tableLayout: "fixed",
        borderCollapse: "collapse",
        ...borders(element.borders),
      }}
    >
      <colgroup>
        {element.colWidths.map((width, i) => (
          <col key={i} style={{ width }} />
        ))}
      </colgroup>
      <tbody>
        {element.data.map((row, i) => (
          <tr key={i} style={{ height: element.rowHeights[i] }}>
            {row.map((cell, j) => {
              if (cell.vMerge || cell.hMerge) return null;
              const isEditingCell = editingCellKey === `${i}:${j}`;
              return (
                <td
                  data-pptx-text=""
                  key={j}
                  colSpan={cell.colSpan}
                  rowSpan={cell.rowSpan}
                  style={{
                    ...cellStyle(cell),
                    opacity: isEditingCell ? 0 : undefined,
                  }}
                  dangerouslySetInnerHTML={{
                    __html: sanitizeHtml(cell.text, true, {
                      adjustLineHeight: true,
                      forRender: true,
                    }),
                  }}
                />
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
