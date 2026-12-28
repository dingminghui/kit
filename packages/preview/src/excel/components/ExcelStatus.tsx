import { FileSpreadsheet, LoaderCircle, RefreshCw } from "lucide-react";

export function ExcelEmptyState() {
  return (
    <div className="m-auto flex flex-col items-center gap-3 p-6 text-sm text-muted-foreground">
      <FileSpreadsheet className="size-9" />
      请选择 Excel 或 CSV 文件，或提供表格地址
    </div>
  );
}

interface ExcelLoadingStateProps {
  progress?: number;
}

export function ExcelLoadingState({ progress }: ExcelLoadingStateProps) {
  return (
    <div
      role="status"
      className="m-auto flex flex-col items-center gap-3 text-sm text-muted-foreground"
    >
      <LoaderCircle className="size-6 motion-safe:animate-spin" />
      <span>
        {progress === 1 ? "正在解析表格" : "正在加载表格"}
        {progress !== undefined && progress < 1 && ` · ${Math.round(progress * 100)}%`}
      </span>
      <progress
        aria-label="加载进度"
        className="h-1 w-40 accent-primary"
        value={progress}
        max={1}
      />
    </div>
  );
}

interface ExcelErrorStateProps {
  error: Error;
  onRetry: () => void;
}

export function ExcelErrorState({ error, onRetry }: ExcelErrorStateProps) {
  return (
    <div
      role="alert"
      className="m-auto flex max-w-md flex-col items-center gap-2 p-6 text-center text-sm"
    >
      <strong>无法加载表格</strong>
      <p className="break-all text-muted-foreground">{error.message}</p>
      <button
        type="button"
        className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-3 py-2 text-primary-foreground transition-colors hover:bg-primary/90"
        onClick={onRetry}
      >
        <RefreshCw className="size-4" />
        重试
      </button>
    </div>
  );
}
