import type { PptxEditorController, PptxExportWarning } from "@kit/pptx";
import { AlertTriangle, Download, Redo2, Undo2 } from "lucide-react";
import { useRef, useState } from "react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import { ExportReport } from "./export/ExportReport.js";
import { ArrangeTools } from "./toolbar/ArrangeTools.js";
import { InsertTools } from "./toolbar/InsertTools.js";
import { StyleTools } from "./toolbar/StyleTools.js";
import { TableTools } from "./toolbar/TableTools.js";
import { TextTools } from "./toolbar/TextTools.js";

export type EditorProps = { editor: PptxEditorController };

export function ExportButton({ editor }: EditorProps) {
  const [error, setError] = useState("");
  const [exportedWarnings, setExportedWarnings] = useState<PptxExportWarning[] | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const activeWarnings = exportedWarnings ?? editor.pendingExportWarnings;
  const reportTitle = exportedWarnings ? "导出提示" : "导出前提示（全量重建）";

  async function download() {
    setError("");
    try {
      const result = await editor.downloadPptx();
      setExportedWarnings(result.warnings);
      setReportOpen(result.warnings.length > 0);
    } catch {
      setError("导出失败，请重试");
    }
  }
  return (
    <div ref={triggerRef} className="cluster">
      {error && (
        <span role="status" className="max-w-48 text-wrap text-danger">
          {error}
        </span>
      )}
      {activeWarnings.length > 0 && (
        <ToolbarButton
          icon={AlertTriangle}
          label="查看导出提示"
          aria-expanded={reportOpen}
          aria-pressed={reportOpen}
          onClick={() => setReportOpen((open) => !open)}
        >
          提示 ({activeWarnings.length})
        </ToolbarButton>
      )}
      <ToolbarButton
        icon={Download}
        className="primary"
        label="导出 .pptx"
        disabled={!editor.numSlides || editor.isExporting}
        onClick={download}
      >
        {editor.isExporting ? "导出中" : "导出 .pptx"}
      </ToolbarButton>
      {reportOpen && activeWarnings.length > 0 && (
        <ExportReport
          editor={editor}
          warnings={activeWarnings}
          title={reportTitle}
          anchorEl={triggerRef.current}
          onClose={() => setReportOpen(false)}
        />
      )}
    </div>
  );
}

export function History({ editor }: EditorProps) {
  return (
    <div className="cluster">
      <ToolbarButton
        label="撤销"
        icon={Undo2}
        disabled={!editor.canUndo && !editor.editingElementId}
        onClick={editor.undo}
      />
      <ToolbarButton label="重做" icon={Redo2} disabled={!editor.canRedo} onClick={editor.redo} />
      <span className="px-1 font-mono text-xs text-secondary">v{editor.version}</span>
    </div>
  );
}

export function Toolbar({ editor }: EditorProps) {
  return (
    <div className="shrink-0">
      <div className="bar">
        <History editor={editor} />
        <InsertTools editor={editor} />
        <ArrangeTools editor={editor} />
      </div>
      <div className="bar bg-muted/40" data-pptx-keep-text-edit="">
        <TextTools editor={editor} />
        <StyleTools editor={editor} />
        <TableTools editor={editor} />
      </div>
    </div>
  );
}
