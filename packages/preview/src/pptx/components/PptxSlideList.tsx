import type { RefObject } from "react";
import { memo } from "react";
import { cn } from "../../utils/cn.js";
import type { PptxPresentation, PptxViewMode } from "../types.js";
import { PptxCanvasOverlay } from "./editor/PptxCanvasOverlay.js";
import { usePptxWorkspace } from "./editor/PptxEditorProvider.js";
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
  const canvas = usePptxWorkspace()?.canvas;
  const { size, themeColors, slides } = presentation;
  const single = viewMode === "single";
  const numbers = single ? [slide] : slides.map((_, index) => index + 1);
  return (
    <div
      ref={viewport}
      tabIndex={0}
      onKeyDown={canvas?.onKeyDown}
      aria-label="PPTX 正文"
      role="region"
      className={cn(
        "relative min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain bg-muted/30 p-4 [overflow-anchor:none] focus-visible:outline-ring focus-visible:-outline-offset-2",
        canvas && "p-12",
      )}
    >
      <div
        className={cn(
          "relative flex w-max min-w-full flex-col items-center gap-4",
          single && "min-h-full justify-center",
          canvas && "gap-12",
        )}
      >
        {numbers.map((number) => {
          const content = (
            <div
              className="absolute top-0 left-0 origin-top-left"
              style={{ transform: `scale(${scale})` }}
            >
              <SlideContent
                slide={slides[number - 1]}
                size={size}
                themeColors={themeColors}
                slideNumber={number}
                editingId={number === slide ? canvas?.editingElementId : null}
                interactive={!canvas}
              />
            </div>
          );
          return (
            <div
              key={number}
              className={cn("relative shrink-0 shadow-md", !canvas && "overflow-clip")}
              style={{ width: size.width * scale, height: size.height * scale }}
            >
              {canvas ? <div className="absolute inset-0 overflow-clip">{content}</div> : content}
              {canvas && number === slide && <PptxCanvasOverlay canvas={canvas} scale={scale} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
