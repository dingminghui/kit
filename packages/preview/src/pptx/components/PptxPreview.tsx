import { useEffect, useState } from "react";
import type { PreviewSource } from "../../types.js";
import { cn } from "../../utils/cn.js";
import { usePptxDocument } from "../hooks/usePptxDocument.js";
import type { PptxPresentation, PptxPreviewProps } from "../types.js";
import { AssetRegistry } from "../utils/normalize.js";
import { PptxEmptyState, PptxErrorState, PptxLoadingState } from "./PptxStatus.js";
import { PptxViewer } from "./PptxViewer.js";

function renderPreviewContent(props: PptxPreviewProps, loadKey: number, reload: () => void) {
  if (props.presentation) {
    return (
      <PptxJsonDocument
        key={props.documentKey ?? "json-document"}
        {...props}
        presentation={props.presentation}
      />
    );
  }
  if (props.source) {
    return <PptxDocument {...props} key={loadKey} source={props.source} onRetry={reload} />;
  }
  return <PptxEmptyState />;
}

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
      {renderPreviewContent(props, load.key, reload)}
    </div>
  );
}

function PptxJsonDocument(props: PptxPreviewProps & { presentation: PptxPresentation }) {
  const { presentation } = props;
  const [assets] = useState(() => new AssetRegistry(presentation));
  useEffect(() => () => assets.dispose(), [assets]);
  if (!presentation.slides.length) return <PptxLoadingState />;
  return <PptxViewer {...props} assets={assets} presentation={presentation} />;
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
