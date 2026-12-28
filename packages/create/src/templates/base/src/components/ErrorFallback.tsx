import type { FallbackProps } from "react-error-boundary";

export function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  const message = error instanceof Error ? error.message : "发生未知错误";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold">页面加载出错</h1>
      <p className="max-w-md text-sm text-muted-foreground">{message}</p>
      <button
        className="rounded-md border border-border px-4 py-2 text-sm font-medium"
        onClick={resetErrorBoundary}
        type="button"
      >
        重试
      </button>
    </div>
  );
}
