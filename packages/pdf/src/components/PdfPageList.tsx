import type { RefObject } from "react";

import type { PdfPageSize, PdfRotation, PdfViewMode, PdfViewerProps } from "../types.js";
import type { PageHighlights, PdfMatch } from "../utils/search.js";
import { PdfSheet } from "./PdfSheet.js";

export interface PdfPageListProps {
  viewport: RefObject<HTMLDivElement | null>;
  pages: number[];
  page: number;
  viewMode: PdfViewMode;
  rotation: PdfRotation;
  sizes: Record<number, PdfPageSize>;
  estimate: PdfPageSize;
  renderStart: number;
  renderEnd: number;
  renderTextLayer: boolean;
  renderAnnotationLayer: boolean;
  renderPageOverlay?: PdfViewerProps["renderPageOverlay"];
  highlights?: Map<number, PageHighlights>;
  activeMatch?: PdfMatch;
  scaleFor: (pageNumber: number) => number;
  onMeasure: (pageNumber: number, size: PdfPageSize) => void;
  onRevealMatch: (match: PdfMatch) => void;
  onLoadError?: (error: Error) => void;
}

export function PdfPageList({
  viewport,
  pages,
  page,
  viewMode,
  rotation,
  sizes,
  estimate,
  renderStart,
  renderEnd,
  renderTextLayer,
  renderAnnotationLayer,
  renderPageOverlay,
  highlights,
  activeMatch,
  scaleFor,
  onMeasure,
  onRevealMatch,
  onLoadError,
}: PdfPageListProps) {
  return (
    <div
      tabIndex={-1}
      aria-label="PDF 正文"
      role="region"
      ref={viewport}
      data-pdf-viewport=""
      data-page={page}
      data-view-mode={viewMode}
      style={{ position: "absolute", inset: 0, overflow: "auto", overflowAnchor: "none" }}
    >
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          width: "max-content",
          minWidth: "100%",
        }}
      >
        {pages.map((number) => {
          const isVisible = number === page || (number >= renderStart && number <= renderEnd);
          const pageActiveMatch = number === activeMatch?.pageNumber ? activeMatch : undefined;

          return (
            <PdfSheet
              key={number}
              number={number}
              natural={sizes[number]}
              estimate={estimate}
              isVisible={isVisible}
              highlights={highlights?.get(number)}
              active={pageActiveMatch}
              onReveal={onRevealMatch}
              scale={scaleFor(number)}
              rotation={rotation}
              renderTextLayer={renderTextLayer}
              renderAnnotationLayer={renderAnnotationLayer}
              renderPageOverlay={renderPageOverlay}
              onLoadError={onLoadError}
              onMeasure={onMeasure}
            />
          );
        })}
      </div>
    </div>
  );
}
