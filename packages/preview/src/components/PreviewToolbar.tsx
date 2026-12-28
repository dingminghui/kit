import { FileText } from "lucide-react";
import { cn } from "../utils/cn.js";

export interface PreviewToolbarProps {
  fileName?: string;
  adapterLabel?: string;
  className?: string;
}

export function PreviewToolbar({ fileName, adapterLabel, className }: PreviewToolbarProps) {
  return (
    <header
      className={cn(
        "flex items-center justify-between border-b border-border bg-muted/40 px-4 py-2.5 text-sm",
        className,
      )}
    >
      <div className="flex items-center gap-2 font-medium text-foreground">
        <FileText className="size-4 text-muted-foreground" />
        <span>{fileName ?? "未选择文件"}</span>
      </div>
      <span className="rounded-md bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
        {adapterLabel ? `渲染器：${adapterLabel}` : "未匹配渲染器"}
      </span>
    </header>
  );
}
