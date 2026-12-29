import { useState } from "react";
import type { PreviewSource } from "../../types.js";
import { cn } from "../../utils/cn.js";
import { usePptxDocument } from "../hooks/usePptxDocument.js";
import type { PptxPreviewProps } from "../types.js";
import { PptxEmptyState, PptxErrorState, PptxLoadingState } from "./PptxStatus.js";
import { PptxViewer } from "./PptxViewer.js";

export function PptxPreview(props: PptxPreviewProps) {
  const { source, className, httpHeaders, withCredentials = false } = props;
  const request = JSON.stringify([httpHeaders ?? {}, withCredentials]);
  const [load, setLoad] = useState({ source, request, key: 0 });
  function reload() {
    setLoad({ source, request, key: load.key + 1 });
  }
  if (load.source !== source || load.request !== request) reload();

  return (
    <div
      className={cn(
        "flex h-full min-h-0 min-w-0 flex-col bg-background text-foreground",
        className,
      )}
    >
      {source ? (
        <PptxDocument {...props} key={load.key} source={source} onRetry={reload} />
      ) : (
        <PptxEmptyState />
      )}
    </div>
  );
}

type PptxDocumentProps = PptxPreviewProps & { source: PreviewSource; onRetry: () => void };

function PptxDocument(props: PptxDocumentProps) {
  const { source, onRetry } = props;
  const { progress, error, presentation, buffer, assets } = usePptxDocument(props);
  if (error) return <PptxErrorState error={error} onRetry={onRetry} />;
  if (!presentation || !buffer || !assets) return <PptxLoadingState progress={progress} />;
  return (
    <PptxViewer
      assets={assets}
      {...props}
      source={source}
      presentation={presentation}
      buffer={buffer}
    />
  );
}
