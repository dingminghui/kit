import type { RefObject } from "react";
import { memo } from "react";
import { cn } from "../../utils/cn.js";
import type { PptxPresentation, PptxViewMode } from "../types.js";
import { PptxSlide } from "./slide/PptxSlide.js";

interface SlideListProps {
  viewport: RefObject<HTMLDivElement | null>;
  presentation: PptxPresentation;
  slide: number;
  viewMode: PptxViewMode;
  scale: number;
}

const SlideContent = memo(PptxSlide);

export function PptxSlideList({ viewport, presentation, slide, viewMode, scale }: SlideListProps) {
  const { size, themeColors, slides } = presentation;
  const single = viewMode === "single";
  const numbers = single ? [slide] : slides.map((_, index) => index + 1);
  return (
    <div
      ref={viewport}
      tabIndex={0}
      aria-label="PPTX 正文"
      role="region"
      className="relative min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain bg-muted/30 p-4 [overflow-anchor:none] focus-visible:outline-ring focus-visible:-outline-offset-2"
    >
      <div
        className={cn(
          "relative flex w-max min-w-full flex-col items-center gap-4",
          single && "min-h-full justify-center",
        )}
      >
        {numbers.map((number) => (
          <div
            key={number}
            className="relative shrink-0 overflow-clip shadow-md"
            style={{ width: size.width * scale, height: size.height * scale }}
          >
            <div
              className="absolute top-0 left-0 origin-top-left"
              style={{ transform: `scale(${scale})` }}
            >
              <SlideContent
                slide={slides[number - 1]}
                size={size}
                themeColors={themeColors}
                slideNumber={number}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
