import type { FilePreviewProps } from "../types.js";
import { cn } from "../utils/cn.js";
import { resolveAdapter } from "../utils/detect.js";
import { PreviewToolbar } from "./PreviewToolbar.js";

export function FilePreview({
  source,
  fileName,
  mimeType,
  adapters = [],
  activeAdapterId,
  rendererProps,
  className,
}: FilePreviewProps) {
  const adapter = resolveAdapter(adapters, { source, fileName, mimeType, activeAdapterId });
  const Renderer = adapter?.component;

  return (
    <section
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-xs",
        className,
      )}
    >
      <PreviewToolbar fileName={fileName} />
      <div className="flex min-h-0 flex-1 flex-col">
        {Renderer ? (
          <Renderer {...rendererProps} fileName={fileName} mimeType={mimeType} source={source} />
        ) : (
          <p className="m-auto p-6 text-center text-sm text-muted-foreground">
            暂未注册对应格式的预览适配器
          </p>
        )}
      </div>
    </section>
  );
}
