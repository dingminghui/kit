import { EditorContent, useEditor } from "@tiptap/react";
import type { Table } from "pptxtojson";
import { useLayoutEffect, useMemo } from "react";
import type { CanvasGestures } from "../../../hooks/usePptxCanvasGestures.js";
import type { PptxFontMap, TableCellCoord } from "../../../types.js";
import { resolveFontFamily } from "../../../utils/fonts.js";
import { textOptions } from "../../../utils/richText.js";
import { getTableCellRect } from "../../../utils/tableGeometry.js";
import { slideTypography } from "../../slide/PptxSlide.js";

interface TableCellEditorProps {
  table: Table & { uid: string };
  cell: TableCellCoord;
  scale: number;
  fontMap?: PptxFontMap;
  attach: CanvasGestures["attachTextEditor"];
  onExit: () => void;
  onMoveCell: (direction: 1 | -1) => void;
}

const cellEditorCss =
  "[data-pptx-inline] .ProseMirror > :first-child { margin-top: 0 !important; }" +
  "[data-pptx-inline] .ProseMirror > :last-child { margin-bottom: 0 !important; }" +
  "[data-pptx-inline] .ProseMirror p:empty { min-height: 1em; min-block-size: 1lh; }";

const alignMap: Record<string, string> = {
  up: "flex-start",
  mid: "center",
  down: "flex-end",
};

export function PptxTableCellEditor({
  table,
  cell,
  scale,
  fontMap,
  attach,
  onExit,
  onMoveCell,
}: TableCellEditorProps) {
  const data = table.data[cell.row]?.[cell.col];
  const rect = getTableCellRect(table, cell.row, cell.col);
  const sessionId = `${table.uid}#${cell.row}:${cell.col}`;
  const options = useMemo(() => textOptions(data?.text ?? "", true), [data?.text]);
  const fontFamily = useMemo(
    () => resolveFontFamily(slideTypography.fontFamily, fontMap),
    [fontMap],
  );
  const editor = useEditor({ ...options, immediatelyRender: false });

  useLayoutEffect(() => {
    if (!editor) return;
    const detach = attach(editor, sessionId);
    editor.commands.focus("end", { scrollIntoView: false });
    return detach;
  }, [editor, attach, sessionId]);

  if (!data || !rect) return null;
  const margins = data.margins;

  return (
    <div
      data-pptx-inline=""
      data-pptx-table-cell-editor={`${cell.row}:${cell.col}`}
      style={{
        pointerEvents: "none",
        position: "absolute",
        transformOrigin: "top left",
        ...slideTypography,
        fontFamily,
        left: (table.left + rect.left) * scale,
        top: (table.top + rect.top) * scale,
        width: rect.width,
        height: rect.height,
        transform: `scale(${scale})`,
        zIndex: 15,
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDownCapture={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onExit();
        } else if (event.key === "Tab") {
          event.preventDefault();
          event.stopPropagation();
          onMoveCell(event.shiftKey ? -1 : 1);
        }
      }}
    >
      <style>{cellEditorCss}</style>
      <div
        style={{
          pointerEvents: "auto",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          justifyContent: alignMap[data.vAlign] ?? "center",
          width: "100%",
          height: "100%",
          boxSizing: "border-box",
          cursor: "text",
          touchAction: "auto",
          userSelect: "text",
          paddingLeft: margins?.l ?? 7.2,
          paddingRight: margins?.r ?? 7.2,
          paddingTop: margins?.t ?? 3.6,
          paddingBottom: margins?.b ?? 3.6,
          color: data.fontColor || undefined,
          backgroundColor: data.fillColor || "rgba(255, 255, 255, 0.96)",
          fontWeight: data.fontBold ? "bold" : undefined,
          outline: "2px solid #2563eb",
          outlineOffset: -1,
        }}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
