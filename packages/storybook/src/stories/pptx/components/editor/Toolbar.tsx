import type { PptxEditorController } from "@kit/pptx";
import { Download, Redo2, Undo2 } from "lucide-react";
import { useState } from "react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import { ArrangeTools } from "./toolbar/ArrangeTools.js";
import { InsertTools } from "./toolbar/InsertTools.js";
import { StyleTools } from "./toolbar/StyleTools.js";
import { TextTools } from "./toolbar/TextTools.js";

export type EditorProps = { editor: PptxEditorController };

export function ExportButton({ editor }: EditorProps) {
  const [message, setMessage] = useState("");
  async function download() {
    setMessage("");
    try {
      const result = await editor.downloadPptx("山野来信.pptx");
      if (result.warnings.length) setMessage(result.warnings[0].message);
    } catch {
      setMessage("导出失败，请重试");
    }
  }
  return (
    <div className="cluster">
      {message && (
        <span role="status" className="max-w-48 text-wrap text-danger">
          {message}
        </span>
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
      </div>
    </div>
  );
}
