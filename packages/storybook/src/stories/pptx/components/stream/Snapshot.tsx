import { useEffect, useState } from "react";
import type { EditorProps } from "../editor/Toolbar.js";
import { ExportButton } from "../editor/Toolbar.js";

export function Snapshot({ editor }: EditorProps) {
  const [json, setJson] = useState("");
  const { serialize, presentation, editingElementId, isPreviewing } = editor;
  useEffect(() => {
    // serialize 会提交内联文本，必须等待用户退出文本或拖动会话。
    if (editingElementId || isPreviewing || !presentation.slides.length) return;
    const id = setTimeout(() => setJson(JSON.stringify(serialize(), null, 2)), 250);
    return () => clearTimeout(id);
  }, [serialize, presentation, editingElementId, isPreviewing]);
  return (
    <footer className="bar border-t border-b-0">
      <details className="min-w-0 flex-1" data-pptx-keep-text-edit="">
        <summary className="cursor-pointer font-medium">
          自动保存 JSON 预览{" "}
          <span className="text-xs text-secondary">{json.length} 字符 · 仅本次演示</span>
        </summary>
        <pre className="mt-2 max-h-36 overflow-auto rounded-md bg-muted p-3 font-mono text-xs">
          {json || "等待页面就绪…"}
        </pre>
      </details>
      <ExportButton editor={editor} />
    </footer>
  );
}
