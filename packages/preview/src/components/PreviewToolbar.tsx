import { FileText } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../utils/cn.js";

export interface PreviewToolbarProps {
  /** 当前预览的文件名 */
  fileName?: string;
  /** 右侧可选扩展操作区 */
  extra?: ReactNode;
  /** 自定义样式类名 */
  className?: string;
}

/** 预览容器顶部标题栏，展示当前文件名与可选右侧扩展区 */
export function PreviewToolbar({ fileName, extra, className }: PreviewToolbarProps) {
  return (
    <header
      className={cn(
        "flex shrink-0 items-center justify-between gap-3 border-b border-border bg-muted/40 px-4 py-2.5 text-sm",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2 font-medium text-foreground">
        <FileText className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate" title={fileName}>
          {fileName ?? "未选择文件"}
        </span>
      </div>
      {extra && <div className="flex shrink-0 items-center gap-2">{extra}</div>}
    </header>
  );
}
