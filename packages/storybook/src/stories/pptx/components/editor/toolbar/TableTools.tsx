import {
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  Columns2,
  Rows2,
  Split,
  Trash2,
} from "lucide-react";
import { ToolbarButton } from "../../../../../components/ui/ToolbarButton.js";
import type { EditorProps } from "../Toolbar.js";
import { toHexColor } from "./color.js";

export function TableTools({ editor }: EditorProps) {
  const table =
    editor.selectedElements.length === 1 && editor.selectedElements[0].type === "table"
      ? editor.selectedElements[0]
      : null;
  if (!table || table.locked) return null;

  const row = editor.editingCell?.uid === table.uid ? editor.editingCell.row : 0;
  const col = editor.editingCell?.uid === table.uid ? editor.editingCell.col : 0;
  const cell = table.data[row]?.[col];
  const canSplit = Boolean(cell && ((cell.rowSpan ?? 1) > 1 || (cell.colSpan ?? 1) > 1));

  return (
    <div className="cluster border-l border-border pl-2" data-pptx-keep-text-edit="">
      <span className="text-xs text-secondary">
        表格 ({row + 1},{col + 1})
      </span>
      <ToolbarButton
        label="下方插入行"
        icon={Rows2}
        onClick={() => editor.insertTableRow(table.uid, row + 1)}
      >
        +行
      </ToolbarButton>
      <ToolbarButton
        label="删除当前行"
        icon={Trash2}
        disabled={table.data.length <= 1}
        onClick={() => editor.deleteTableRow(table.uid, row)}
      >
        -行
      </ToolbarButton>
      <ToolbarButton
        label="右侧插入列"
        icon={Columns2}
        onClick={() => editor.insertTableCol(table.uid, col + 1)}
      >
        +列
      </ToolbarButton>
      <ToolbarButton
        label="删除当前列"
        icon={Trash2}
        disabled={(table.data[0]?.length ?? 0) <= 1}
        onClick={() => editor.deleteTableCol(table.uid, col)}
      >
        -列
      </ToolbarButton>
      <label className="cluster text-xs text-secondary">
        底色
        <input
          type="color"
          aria-label="单元格背景色"
          className="size-7 cursor-pointer rounded border border-border bg-card p-0.5"
          value={toHexColor(cell?.fillColor, "#ffffff")}
          onChange={(e) =>
            editor.updateTableCell(table.uid, row, col, { fillColor: e.target.value })
          }
        />
      </label>
      <ToolbarButton
        label="单元格顶端对齐"
        icon={AlignVerticalJustifyStart}
        aria-pressed={cell?.vAlign === "up"}
        onClick={() => editor.updateTableCell(table.uid, row, col, { vAlign: "up" })}
      />
      <ToolbarButton
        label="单元格居中对齐"
        icon={AlignVerticalJustifyCenter}
        aria-pressed={cell?.vAlign === "mid"}
        onClick={() => editor.updateTableCell(table.uid, row, col, { vAlign: "mid" })}
      />
      <ToolbarButton
        label="单元格底端对齐"
        icon={AlignVerticalJustifyEnd}
        aria-pressed={cell?.vAlign === "down"}
        onClick={() => editor.updateTableCell(table.uid, row, col, { vAlign: "down" })}
      />
      {canSplit && (
        <ToolbarButton
          label="拆分单元格"
          icon={Split}
          onClick={() => editor.splitTableCell(table.uid, row, col)}
        >
          拆分
        </ToolbarButton>
      )}
    </div>
  );
}
