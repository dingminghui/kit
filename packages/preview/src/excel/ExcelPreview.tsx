import { FileSpreadsheet } from "lucide-react";
import type { PreviewRendererProps } from "../types.js";

export function ExcelPreview({ fileName }: PreviewRendererProps) {
  return (
    <div className="m-auto flex flex-col items-center gap-2 p-6 text-center">
      <FileSpreadsheet className="size-8 text-muted-foreground" />
      <p className="text-base font-semibold text-foreground">
        Excel 预览占位（@kit/preview/excel）
      </p>
      <p className="text-sm text-muted-foreground">
        {fileName ? `当前文件：${fileName}` : "待接入 exceljs / 表格渲染逻辑"}
      </p>
    </div>
  );
}
