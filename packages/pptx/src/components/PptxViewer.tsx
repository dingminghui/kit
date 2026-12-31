import { useImperativeHandle, useLayoutEffect } from "react";
import { useLatest } from "../hooks/useLatest.js";
import { usePptxDocument } from "../hooks/usePptxDocument.js";
import { usePptxFonts } from "../hooks/usePptxFonts.js";
import { usePptxSearch } from "../hooks/usePptxSearch.js";
import { usePptxViewport } from "../hooks/usePptxViewport.js";
import type { PptxViewerProps } from "../types.js";
import { downloadPptx, exportAndDownloadPptx } from "../utils/actions.js";
import { AssetRegistry } from "../utils/normalize.js";
import { DEFAULT_STREAM_SLIDE_SIZE } from "../utils/stream.js";
import { shouldMountSlide } from "../utils/virtual.js";
import { PptxSlide } from "./slide/PptxSlide.js";

const emptyTexts: string[] = [];
export function PptxViewer(props: PptxViewerProps) {
  const { viewMode = "continuous", style, className, viewerRef, source, fileName, fontMap } = props;
  const doc = usePptxDocument(props);
  const { presentation, status } = doc;
  const size = presentation?.size ?? DEFAULT_STREAM_SLIDE_SIZE;
  usePptxFonts(presentation?.usedFonts, props);
  const view = usePptxViewport(props, size, presentation?.slides.length ?? 0);
  const { viewport, slide, scale, visibleRange } = view;
  const search = usePptxSearch(
    presentation?.slideTexts ?? emptyTexts,
    props.searchQuery ?? "",
    viewMode,
    view,
    props.activeMatchIndex,
  );
  const onSearch = useLatest(props.onSearchStateChange);
  useLayoutEffect(() => {
    onSearch.current?.(search.state);
  }, [onSearch, search.state]);
  useImperativeHandle(viewerRef, () => ({
    goToSlide: view.navigate,
    nextSlide: view.goNext,
    prevSlide: view.goPrev,
    searchNext: search.goToNextMatch,
    searchPrev: search.goToPrevMatch,
    goToMatch: search.goToMatch,
    clearSearch: search.clearSearch,
    reload: doc.reload,
    async download(name) {
      if (doc.buffer) return downloadPptx(doc.buffer, source, name ?? fileName);
      if (presentation)
        await exportAndDownloadPptx(
          presentation,
          doc.assets ?? new AssetRegistry(),
          source,
          name ?? fileName,
        );
    },
  }));
  const single = viewMode === "single";
  const numbers = single ? [slide] : presentation?.slides.map((_, i) => i + 1);
  const slideWidth = size.width * scale;
  const slideHeight = size.height * scale;
  return (
    <div
      data-pptx-viewer=""
      data-status={status}
      data-slide={slide}
      data-scale={scale}
      data-view-mode={viewMode}
      ref={viewport}
      tabIndex={-1}
      role="region"
      aria-label="幻灯片预览"
      className={className}
      style={{ position: "relative", overflow: "auto", overflowAnchor: "none", ...style }}
    >
      {presentation && (
        <div
          style={{
            display: "flex",
            width: "max-content",
            minWidth: "100%",
            minHeight: single ? "100%" : undefined,
            flexDirection: "column",
            alignItems: "center",
            justifyContent: single ? "center" : undefined,
          }}
        >
          {numbers?.map((number) => {
            if (number <= 0) return null;
            const slideData = presentation.slides[number - 1];
            const mounted = single || shouldMountSlide(number, visibleRange, slide);
            if (!mounted) {
              return (
                <div
                  key={number}
                  data-pptx-slide={number}
                  data-pptx-placeholder=""
                  data-scale={scale}
                  data-pptx-slide-id={slideData.slideId}
                  style={{
                    position: "relative",
                    flexShrink: 0,
                    width: slideWidth,
                    height: slideHeight,
                  }}
                />
              );
            }
            return (
              <PptxSlide
                key={number}
                slide={slideData}
                size={size}
                themeColors={presentation.themeColors}
                slideNumber={number}
                scale={scale}
                fontMap={fontMap}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
