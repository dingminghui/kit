import { LoaderCircle, Presentation, RefreshCw } from "lucide-react";

export function PptxEmptyState() {
  return (
    <div className="m-auto flex flex-col items-center gap-3 p-6 text-sm text-muted-foreground">
      <Presentation className="size-9" />
      请选择 PPTX 文件或提供 PPTX 地址
    </div>
  );
}

interface PptxLoadingStateProps {
  progress?: number;
}

export function PptxLoadingState({ progress }: PptxLoadingStateProps) {
  return (
    <div
      role="status"
      className="m-auto flex flex-col items-center gap-3 text-sm text-muted-foreground"
    >
      <LoaderCircle className="size-6 motion-safe:animate-spin" />
      <span>正在加载 PPTX{progress !== undefined && ` · ${Math.round(progress * 100)}%`}</span>
      <progress
        aria-label="加载进度"
        className="h-1 w-40 accent-primary"
        value={progress}
        max={1}
      />
    </div>
  );
}

interface PptxErrorStateProps {
  error: Error;
  onRetry: () => void;
}

export function PptxErrorState({ error, onRetry }: PptxErrorStateProps) {
  return (
    <div
      role="alert"
      className="m-auto flex max-w-md flex-col items-center gap-2 p-6 text-center text-sm"
    >
      <strong>无法加载 PPTX</strong>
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
