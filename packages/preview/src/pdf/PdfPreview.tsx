import { FileText } from "lucide-react";
import type { PreviewRendererProps } from "../types.js";

export function PdfPreview({ fileName }: PreviewRendererProps) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <FileText className="size-8 text-muted-foreground" />
      <p className="text-base font-semibold text-foreground">PDF 预览占位（@kit/preview/pdf）</p>
      <p className="text-sm text-muted-foreground">
        {fileName ? `当前文件：${fileName}` : "待接入 pdfjs-dist 渲染逻辑"}
      </p>
    </div>
  );
}
