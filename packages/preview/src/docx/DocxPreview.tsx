import { FileType } from "lucide-react";
import type { PreviewRendererProps } from "../types.js";

export function DocxPreview({ fileName }: PreviewRendererProps) {
  return (
    <div className="m-auto flex flex-col items-center gap-2 p-6 text-center">
      <FileType className="size-8 text-muted-foreground" />
      <p className="text-base font-semibold text-foreground">Word 预览占位（@kit/preview/docx）</p>
      <p className="text-sm text-muted-foreground">
        {fileName ? `当前文件：${fileName}` : "待接入 docx-preview 渲染逻辑"}
      </p>
    </div>
  );
}
