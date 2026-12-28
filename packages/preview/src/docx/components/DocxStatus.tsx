import { FileText, LoaderCircle, RefreshCw } from "lucide-react";

export function DocxEmptyState() {
  return (
    <div className="m-auto flex flex-col items-center gap-3 p-6 text-sm text-muted-foreground">
      <FileText className="size-9" />
      请选择 Word 文件或提供 Word 文档地址
    </div>
  );
}

interface DocxLoadingStateProps {
  progress?: number;
}

export function DocxLoadingState({ progress }: DocxLoadingStateProps) {
  return (
    <div
      role="status"
      className="m-auto flex flex-col items-center gap-3 text-sm text-muted-foreground"
    >
      <LoaderCircle className="size-6 motion-safe:animate-spin" />
      <span>正在加载 Word 文档{progress !== undefined && ` · ${Math.round(progress * 100)}%`}</span>
      <progress
        aria-label="加载进度"
        className="h-1 w-40 accent-primary"
        value={progress}
        max={1}
      />
    </div>
  );
}

interface DocxErrorStateProps {
  error: Error;
  onRetry: () => void;
}

export function DocxErrorState({ error, onRetry }: DocxErrorStateProps) {
  return (
    <div
      role="alert"
      className="m-auto flex max-w-md flex-col items-center gap-2 p-6 text-center text-sm"
    >
      <strong>无法加载 Word 文档</strong>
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
