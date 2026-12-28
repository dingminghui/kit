import { FileText, LoaderCircle, RefreshCw } from "lucide-react";

export function PdfEmptyState() {
  return (
    <div className="m-auto flex flex-col items-center gap-3 p-6 text-sm text-muted-foreground">
      <FileText className="size-9" />
      请选择 PDF 文件或提供 PDF 地址
    </div>
  );
}

interface PdfLoadingStateProps {
  progress?: number;
}

export function PdfLoadingState({ progress }: PdfLoadingStateProps) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
      <LoaderCircle className="size-6 motion-safe:animate-spin" />
      <span>正在加载 PDF{progress !== undefined && ` · ${Math.round(progress * 100)}%`}</span>
      <progress
        aria-label="加载进度"
        className="h-1 w-40 accent-primary"
        value={progress}
        max={1}
      />
    </div>
  );
}

interface PdfErrorStateProps {
  error: Error;
  onRetry: () => void;
}

export function PdfErrorState({ error, onRetry }: PdfErrorStateProps) {
  return (
    <div
      role="alert"
      className="m-auto flex max-w-md flex-col items-center gap-2 p-6 text-center text-sm"
    >
      <strong>无法加载 PDF</strong>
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
