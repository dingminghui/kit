import { memo, useCallback, useMemo } from "react";
import { Page } from "react-pdf";
import type { PdfPageSize, PdfRotation, PdfViewerProps } from "../types.js";
import type { PageHighlights, PdfMatch } from "../utils/search.js";
import { createTextRenderer } from "../utils/search.js";

export interface PdfSheetProps extends Pick<
  PdfViewerProps,
  "renderTextLayer" | "renderAnnotationLayer" | "renderPageOverlay" | "onLoadError"
> {
  number: number;
  /** 未测量时使用首张纸的尺寸占位 */
  estimate: PdfPageSize;
  natural?: PdfPageSize;
  scale: number;
  rotation: PdfRotation;
  isVisible: boolean;
  onMeasure: (number: number, size: PdfPageSize) => void;
  highlights?: PageHighlights;
  active?: PdfMatch;
  onReveal: (match: PdfMatch) => void;
}

/** 保留固定尺寸的纸张，离开渲染范围时释放画布和文本层。 */
export const PdfSheet = memo(function PdfSheet({
  number,
  natural,
  estimate,
  scale,
  rotation,
  isVisible,
  renderTextLayer,
  renderAnnotationLayer,
  renderPageOverlay,
  onLoadError,
  onMeasure,
  highlights,
  active,
  onReveal,
}: PdfSheetProps) {
  const sideways = rotation % 180 !== 0;
  const paper = natural ?? estimate;
  const renderer = useMemo(
    () => highlights && createTextRenderer(highlights, active?.matchIndexInPage),
    [highlights, active],
  );
  const reveal = useCallback(() => {
    if (active) onReveal(active);
  }, [active, onReveal]);
  const width = Math.floor(scale * (sideways ? paper.height : paper.width));
  const height = Math.floor(scale * (sideways ? paper.width : paper.height));
  return (
    <div
      data-sheet={number}
      data-visible={isVisible}
      style={{
        position: "relative",
        width,
        height,
      }}
    >
      {isVisible && (
        <Page
          pageNumber={number}
          suspense={false}
          noData={null}
          rotate={natural && (natural.rotation + rotation) % 360}
          scale={scale}
          loading={null}
          error={null}
          renderMode={natural ? "canvas" : "none"}
          renderTextLayer={!!natural && renderTextLayer}
          renderAnnotationLayer={!!natural && renderAnnotationLayer}
          customTextRenderer={renderer}
          onRenderTextLayerSuccess={reveal}
          onLoadError={onLoadError}
          onRenderError={onLoadError}
          onLoadSuccess={(pdfPage) => {
            if (natural) return;
            const { width: pageW, height: pageH } = pdfPage.getViewport({ scale: 1 });
            onMeasure(number, { width: pageW, height: pageH, rotation: pdfPage.rotate });
          }}
        />
      )}
      {isVisible && renderPageOverlay && (
        <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 20 }}>
          {renderPageOverlay({ pageNumber: number, scale, width, height, rotation })}
        </div>
      )}
    </div>
  );
});
