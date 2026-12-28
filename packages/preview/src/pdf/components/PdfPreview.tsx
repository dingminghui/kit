import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Document } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import type { PreviewSource } from "../../types.js";
import { cn } from "../../utils/cn.js";
import type { PdfPreviewProps } from "../types.js";
import { clamp, normalizePdfSource } from "../utils/source.js";
import { configurePdfWorker, defaultCMapUrl, defaultFontUrl } from "../utils/worker.js";
import { PdfEmptyState, PdfErrorState, PdfLoadingState } from "./PdfStatus.js";
import { PdfViewer } from "./PdfViewer.js";

/**
 * PDF 预览顶层组件。
 * 当 source 变化或点击重试时，通过递增 key 重新挂载内部 PdfDocument，确保页码、旋转与错误态完整重置。
 */
export function PdfPreview(props: PdfPreviewProps) {
  const { source, className } = props;
  const [load, setLoad] = useState({ source, key: 0 });
  if (load.source !== source) setLoad({ source, key: load.key + 1 });

  return (
    <div
      className={cn(
        "flex h-full min-h-0 min-w-0 flex-col bg-background text-foreground",
        className,
      )}
    >
      {source ? (
        <PdfDocument
          key={load.key}
          {...props}
          source={source}
          onRetry={() => setLoad({ source, key: load.key + 1 })}
        />
      ) : (
        <PdfEmptyState />
      )}
    </div>
  );
}

type PdfDocumentProps = PdfPreviewProps & {
  source: PreviewSource;
  onRetry: () => void;
};

/** 负责配置 Worker、加载 PDF 文档并处理加载进度与错误态 */
function PdfDocument(props: PdfDocumentProps) {
  const {
    source,
    httpHeaders,
    withCredentials,
    workerSrc,
    cMapUrl = defaultCMapUrl,
    cMapPacked = true,
    standardFontDataUrl = defaultFontUrl,
    onLoadSuccess,
    onLoadError,
    onRetry,
  } = props;

  const [progress, setProgress] = useState<number>();
  const [error, setError] = useState<Error>();
  const navigateRef = useRef<(page: number) => void>(null);

  useLayoutEffect(() => configurePdfWorker(workerSrc), [workerSrc]);

  // 缓存 file 与 options 引用，避免工具栏交互重渲染时导致 react-pdf 重新拉取并解析文档
  const file = useMemo(
    () => normalizePdfSource(source, httpHeaders, withCredentials),
    [source, httpHeaders, withCredentials],
  );
  const options = useMemo(
    () => ({ cMapUrl, cMapPacked, standardFontDataUrl }),
    [cMapUrl, cMapPacked, standardFontDataUrl],
  );

  function handleError(reason: Error) {
    setError(reason);
    onLoadError?.(reason);
  }

  if (error) {
    return <PdfErrorState error={error} onRetry={onRetry} />;
  }

  return (
    <Document
      className="flex min-h-0 flex-1 flex-col [&>.react-pdf__message]:m-auto"
      file={file}
      options={options}
      suspense={false}
      externalLinkTarget="_blank"
      onItemClick={({ pageNumber }) => navigateRef.current?.(pageNumber)}
      onPassword={(submit) => submit(null)}
      onSourceError={handleError}
      onLoadError={handleError}
      onLoadSuccess={({ numPages }) => onLoadSuccess?.({ numPages })}
      onLoadProgress={({ loaded, total }) =>
        setProgress(total > 0 ? clamp(loaded / total, 0, 1) : undefined)
      }
      error={null}
      loading={<PdfLoadingState progress={progress} />}
    >
      {({ pdf }) => (
        <PdfViewer
          {...props}
          key={pdf.loadingTask.docId}
          pdf={pdf}
          navigateRef={navigateRef}
          onLoadError={handleError}
        />
      )}
    </Document>
  );
}
