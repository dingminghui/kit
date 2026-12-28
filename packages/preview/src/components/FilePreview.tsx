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
  className,
}: FilePreviewProps) {
  const adapter = resolveAdapter(adapters, { source, fileName, activeAdapterId });
  const Renderer = adapter?.component;

  return (
    <section
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-xs",
        className,
      )}
    >
      <PreviewToolbar adapterLabel={adapter?.label} fileName={fileName} />
      <div className="flex flex-1 items-center justify-center p-6 text-muted-foreground">
        {Renderer ? (
          <Renderer fileName={fileName} mimeType={mimeType} source={source} />
        ) : (
          <p className="text-sm">暂未注册对应格式的预览适配器</p>
        )}
      </div>
    </section>
  );
}
