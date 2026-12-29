import { memo } from "react";
import { cn } from "../../../utils/cn.js";
import type { PptxPresentation } from "../../types.js";
import { PptxSlide } from "../slide/PptxSlide.js";
import type { SlideActionsProps } from "./SlideActions.js";
import { SlideActions } from "./SlideActions.js";

interface ThumbnailProps {
  pages?: SlideActionsProps["pages"];
  slideId?: string;
  presentation: PptxPresentation;
  number: number;
  active: boolean;
  onNavigate: (slide: number) => void;
}

const width = 136;

export const PptxThumbnailItem = memo(function PptxThumbnailItem({
  pages,
  slideId,
  presentation,
  number,
  active,
  onNavigate,
}: ThumbnailProps) {
  const { slides, size, themeColors } = presentation;
  const scale = width / size.width;
  const thumbnail = (
    <button
      type="button"
      aria-label={`第 ${number} 页`}
      aria-current={active ? "page" : undefined}
      onClick={() => onNavigate(number)}
      className={cn(
        "flex w-full cursor-pointer flex-col items-center gap-2 rounded-md py-3 text-xs text-muted-foreground hover:bg-muted",
        active && "bg-accent font-medium text-accent-foreground",
      )}
    >
      <div
        aria-hidden="true"
        style={{ width, height: size.height * scale }}
        className={cn(
          "relative overflow-clip bg-card shadow-sm ring-1 ring-border",
          active && "ring-2 ring-primary",
        )}
      >
        <div
          className="absolute top-0 left-0 origin-top-left text-left"
          style={{ transform: `scale(${scale})` }}
        >
          <PptxSlide
            slide={slides[number - 1]}
            size={size}
            themeColors={themeColors}
            interactive={false}
          />
        </div>
      </div>
      {number}
    </button>
  );
  if (!pages || !slideId) return thumbnail;
  return (
    <SlideActions
      pages={pages}
      slideId={slideId}
      count={slides.length}
      index={number - 1}
      active={active}
    >
      {thumbnail}
    </SlideActions>
  );
});
