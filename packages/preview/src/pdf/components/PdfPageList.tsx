import type { RefObject } from "react";
import { cn } from "../../utils/cn.js";
import type { PdfPageSize, PdfRotation, PdfViewMode } from "../types.js";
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
  highlights,
  activeMatch,
  scaleFor,
  onMeasure,
  onRevealMatch,
  onLoadError,
}: PdfPageListProps) {
  return (
    <div
      tabIndex={0}
      aria-label="PDF 正文"
      role="region"
      ref={viewport}
      className="relative min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain bg-muted/30 p-4 [overflow-anchor:none] focus-visible:outline-ring focus-visible:-outline-offset-2"
    >
      <div
        className={cn(
          "relative flex w-max min-w-full flex-col items-center gap-4",
          viewMode === "single" && "min-h-full justify-center",
        )}
      >
        {pages.map((number) => {
          const isVisible =
            number === page ||
            number === activeMatch?.pageNumber ||
            (number >= renderStart && number <= renderEnd);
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
              onLoadError={onLoadError}
              onMeasure={onMeasure}
            />
          );
        })}
      </div>
    </div>
  );
}
