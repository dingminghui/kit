import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { PreviewSource } from "../../types.js";
import { cn } from "../../utils/cn.js";
import { useDocxDocument } from "../hooks/useDocxDocument.js";
import type { DocxPreviewProps } from "../types.js";
import { getRenderOptions } from "../utils/render.js";
import { DocxEmptyState, DocxErrorState, DocxLoadingState } from "./DocxStatus.js";
import { DocxViewer } from "./DocxViewer.js";

export function DocxPreview(props: DocxPreviewProps) {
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
        <DocxDocument {...props} key={load.key} source={source} onRetry={reload} />
      ) : (
        <DocxEmptyState />
      )}
    </div>
  );
}

type DocxDocumentProps = DocxPreviewProps & { source: PreviewSource; onRetry: () => void };

function DocxDocument(props: DocxDocumentProps) {
  const { source, httpHeaders, withCredentials = false, onLoadError, onRetry } = props;
  const [error, setError] = useState<Error>();
  const errorRef = useRef(onLoadError);
  useLayoutEffect(() => {
    errorRef.current = onLoadError;
  }, [onLoadError]);

  const handleError = useCallback((reason: Error) => {
    setError(reason);
    errorRef.current?.(reason);
  }, []);

  const { buffer, progress } = useDocxDocument(source, httpHeaders, withCredentials, handleError);
  if (error) return <DocxErrorState error={error} onRetry={onRetry} />;
  if (!buffer) return <DocxLoadingState progress={progress} />;

  const options = getRenderOptions(props);
  return (
    <DocxViewer
      {...props}
      key={JSON.stringify(options)}
      options={options}
      source={source}
      buffer={buffer}
      onLoadError={handleError}
    />
  );
}
