import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Document } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { useLatest } from "../hooks/useLatest.js";
import type { PdfStatus, PdfViewerHandle, PdfViewerProps } from "../types.js";
import { downloadPdf } from "../utils/actions.js";
import { clamp, normalizePdfSource } from "../utils/source.js";
import { configurePdfWorker, defaultCMapUrl, defaultFontUrl } from "../utils/worker.js";
import { PdfPages } from "./PdfPages.js";

export function PdfViewer(props: PdfViewerProps) {
  const {
    source,
    httpHeaders,
    withCredentials,
    workerSrc,
    cMapUrl,
    cMapPacked,
    standardFontDataUrl,
  } = props;
  const config = JSON.stringify([
    httpHeaders,
    withCredentials,
    workerSrc,
    cMapUrl,
    cMapPacked,
    standardFontDataUrl,
  ]);
  const [load, setLoad] = useState({ source, config, key: 0 });
  function reload() {
    setLoad({ source, config, key: load.key + 1 });
  }
  if (load.source !== source || load.config !== config) reload();
  return <PdfDocument key={load.key} {...props} reload={reload} />;
}

function PdfDocument(props: PdfViewerProps & { reload: () => void }) {
  const {
    source,
    workerSrc,
    style,
    className,
    viewerRef,
    httpHeaders,
    withCredentials,
    cMapUrl = defaultCMapUrl,
    cMapPacked = true,
    standardFontDataUrl = defaultFontUrl,
  } = props;
  const [status, setStatus] = useState<PdfStatus>(source ? "loading" : "idle");
  const events = useLatest(props);
  const controls = useRef<Omit<PdfViewerHandle, "download" | "reload">>(null);
  // 外层在源或加载参数变化时重建实例，避免受控更新反复触发解析。
  const [file] = useState(() =>
    source ? normalizePdfSource(source, httpHeaders, withCredentials) : null,
  );
  const options = useMemo(
    () => ({ cMapUrl, cMapPacked, standardFontDataUrl }),
    [cMapUrl, cMapPacked, standardFontDataUrl],
  );
  const alive = useRef(true);
  useLayoutEffect(() => {
    alive.current = true;
    if (source) configurePdfWorker(workerSrc);
    events.current.onStatusChange?.(source ? "loading" : "idle");
    events.current.onLoadProgress?.(undefined);
    return () => {
      alive.current = false;
    };
  }, [events, source, workerSrc]);
  const fail = useCallback(
    (error: Error) => {
      if (!alive.current) return;
      alive.current = false;
      setStatus("error");
      events.current.onStatusChange?.("error");
      events.current.onLoadError?.(error);
    },
    [events],
  );
  const ready = useCallback<NonNullable<PdfViewerProps["onLoadSuccess"]>>(
    (info) => {
      if (!alive.current) return;
      setStatus("ready");
      events.current.onLoadProgress?.(1);
      events.current.onStatusChange?.("ready");
      events.current.onLoadSuccess?.(info);
    },
    [events],
  );
  useImperativeHandle(
    viewerRef,
    () => ({
      reload: () => events.current.reload(),
      async download(name) {
        const current = events.current;
        if (current.source)
          await downloadPdf({
            source: current.source,
            httpHeaders: current.httpHeaders,
            withCredentials: current.withCredentials,
            fileName: name ?? current.fileName,
          });
      },
      goToPage: (page) => controls.current?.goToPage(page),
      nextPage: () => controls.current?.nextPage(),
      prevPage: () => controls.current?.prevPage(),
      searchNext: () => controls.current?.searchNext(),
      searchPrev: () => controls.current?.searchPrev(),
      goToMatch: (index) => controls.current?.goToMatch(index),
      clearSearch: () => controls.current?.clearSearch(),
    }),
    [events],
  );
  return (
    <div
      data-viewer="pdf"
      data-status={status}
      className={className}
      style={{ position: "relative", width: "100%", height: "100%", ...style }}
    >
      {file && status !== "error" && (
        <Document
          file={file}
          options={options}
          suspense={false}
          externalLinkTarget="_blank"
          onItemClick={({ pageNumber }) => controls.current?.goToPage(pageNumber)}
          onPassword={(submit) => submit(null)}
          onLoadError={fail}
          onSourceError={fail}
          onLoadProgress={({ loaded, total }) => {
            if (alive.current && status === "loading")
              events.current.onLoadProgress?.(total > 0 ? clamp(loaded / total, 0, 1) : undefined);
          }}
          loading={null}
          error={null}
          noData={null}
        >
          {({ pdf }) => (
            <PdfPages
              pdf={pdf}
              controls={controls}
              options={props}
              onReady={ready}
              onError={fail}
            />
          )}
        </Document>
      )}
    </div>
  );
}
