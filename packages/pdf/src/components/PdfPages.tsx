import type { PDFDocumentProxy } from "pdfjs-dist";
import type { Ref } from "react";
import { useCallback, useEffect, useImperativeHandle, useState } from "react";
import { useLatest } from "../hooks/useLatest.js";
import { usePdfOutline } from "../hooks/usePdfOutline.js";
import { usePdfSearch } from "../hooks/usePdfSearch.js";
import { usePdfViewport } from "../hooks/usePdfViewport.js";
import type { PdfPageSize, PdfViewerHandle, PdfViewerProps } from "../types.js";
import { getPageScale } from "../utils/source.js";
import { PdfPageList } from "./PdfPageList.js";

interface PagesProps {
  pdf: PDFDocumentProxy;
  options: PdfViewerProps;
  controls: Ref<Omit<PdfViewerHandle, "download" | "reload">>;
  onReady: NonNullable<PdfViewerProps["onLoadSuccess"]>;
  onError: (error: Error) => void;
}

const fallback: PdfPageSize = { width: 595, height: 842, rotation: 0 };

export function PdfPages({ pdf, options, controls, onReady, onError }: PagesProps) {
  const {
    viewMode = "continuous",
    rotation = 0,
    scale: zoom = 1,
    fitMode = options.scale === undefined ? "auto" : "custom",
    minScale = 0.25,
    maxScale = 3,
    renderTextLayer = true,
    renderAnnotationLayer = true,
  } = options;
  const { numPages } = pdf;
  const [sizes, setSizes] = useState<Record<number, PdfPageSize>>({});
  const rememberSize = useCallback((number: number, value: PdfPageSize) => {
    setSizes((prev) => (prev[number] ? prev : { ...prev, [number]: value }));
  }, []);
  const estimate = sizes[1] ?? fallback;
  const { viewport, size, page, navigate, renderStart, renderEnd } = usePdfViewport({
    ...options,
    numPages,
    viewMode,
    rotation,
    zoom,
    fitMode,
    sizes,
  });
  const { active, highlights, reveal, ...search } = usePdfSearch(options, pdf, navigate, viewport);
  const outline = usePdfOutline(pdf);
  useImperativeHandle(controls, () => ({
    ...search,
    goToPage: navigate,
    nextPage: () => navigate(page + 1),
    prevPage: () => navigate(page - 1),
  }));
  useEffect(() => {
    if (outline) onReady({ pdf, numPages, outline });
  }, [pdf, numPages, outline, onReady]);
  function scaleFor(number: number) {
    return getPageScale(
      sizes[number] ?? estimate,
      size,
      rotation,
      fitMode,
      zoom,
      minScale,
      maxScale,
    );
  }
  const scale = scaleFor(page);
  const measured = !!sizes[page] && size.width > 0;
  const onScale = useLatest(options.onScaleChange);
  useEffect(() => {
    if (measured) onScale.current?.(scale);
  }, [scale, measured, onScale]);
  const pages = viewMode === "single" ? [page] : Array.from({ length: numPages }, (_, i) => i + 1);
  return (
    <PdfPageList
      viewport={viewport}
      pages={pages}
      page={page}
      viewMode={viewMode}
      rotation={rotation}
      sizes={sizes}
      estimate={estimate}
      renderStart={renderStart}
      renderEnd={renderEnd}
      renderTextLayer={renderTextLayer}
      renderAnnotationLayer={renderAnnotationLayer}
      renderPageOverlay={options.renderPageOverlay}
      highlights={highlights}
      activeMatch={active}
      scaleFor={scaleFor}
      onMeasure={rememberSize}
      onRevealMatch={reveal}
      onLoadError={onError}
    />
  );
}
