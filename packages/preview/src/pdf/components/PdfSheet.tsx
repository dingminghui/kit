import { memo, useCallback, useMemo } from "react";
import { Page } from "react-pdf";
import type { PdfPageSize, PdfPreviewProps, PdfRotation } from "../types.js";
import type { PageHighlights, PdfMatch } from "../utils/search.js";
import { createTextRenderer } from "../utils/search.js";

export interface PdfSheetProps extends Pick<
  PdfPreviewProps,
  "renderTextLayer" | "renderAnnotationLayer" | "onLoadError"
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
  return (
    <div
      data-sheet={number}
      className="shrink-0 bg-white shadow-md ring-1 ring-border"
      style={{
        width: Math.floor(scale * (sideways ? paper.height : paper.width)),
        height: Math.floor(scale * (sideways ? paper.width : paper.height)),
      }}
    >
      {isVisible && (
        <Page
          pageNumber={number}
          rotate={natural && (natural.rotation + rotation) % 360}
          scale={scale}
          loading={null}
          error={null}
          renderMode={natural ? "canvas" : "none"}
          renderTextLayer={!!natural && (renderTextLayer || !!highlights)}
          renderAnnotationLayer={!!natural && renderAnnotationLayer}
          customTextRenderer={renderer}
          onRenderTextLayerSuccess={reveal}
          onLoadError={onLoadError}
          onRenderError={onLoadError}
          onLoadSuccess={(pdfPage) => {
            if (natural) return;
            const { width, height } = pdfPage.getViewport({ scale: 1 });
            onMeasure(number, { width, height, rotation: pdfPage.rotate });
          }}
        />
      )}
    </div>
  );
});
