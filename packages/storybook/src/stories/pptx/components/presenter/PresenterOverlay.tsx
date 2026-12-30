import type { PptxFontMap, PptxPresentation, PptxPresenterHandle } from "@kit/pptx";
import { PptxPresenter } from "@kit/pptx";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, StickyNote, X } from "lucide-react";
import { useRef, useState } from "react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import { PresenterNotes } from "./PresenterNotes.js";

export function PresenterOverlay({
  presentation,
  slide,
  onSlideChange,
  onExit,
  fontMap,
}: {
  presentation: PptxPresentation;
  slide: number;
  onSlideChange: (slide: number) => void;
  onExit: () => void;
  fontMap?: PptxFontMap;
}) {
  const presenterRef = useRef<PptxPresenterHandle>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const total = presentation.slides.length;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <div
        data-pptx-presenter-control=""
        className="border-border bg-card/95 text-foreground flex shrink-0 items-center gap-2 border-b px-4 py-2 backdrop-blur-sm"
      >
        <ToolbarButton
          icon={ChevronLeft}
          label="上一页"
          disabled={slide <= 1}
          onClick={() => presenterRef.current?.prevSlide()}
        />
        <span className="text-secondary text-xs tabular-nums">
          {slide} / {total}
        </span>
        <ToolbarButton
          icon={ChevronRight}
          label="下一页"
          disabled={slide >= total}
          onClick={() => presenterRef.current?.nextSlide()}
        />
        <ToolbarButton
          icon={StickyNote}
          label="备注"
          aria-pressed={showNotes}
          onClick={() => setShowNotes((v) => !v)}
        />
        <ToolbarButton
          icon={fullscreen ? Minimize2 : Maximize2}
          label={fullscreen ? "退出全屏" : "全屏"}
          onClick={() => void presenterRef.current?.toggleFullscreen()}
        />
        <div className="ml-auto">
          <ToolbarButton icon={X} label="结束放映" onClick={onExit} />
        </div>
      </div>
      <PptxPresenter
        className="min-h-0 flex-1"
        presenterRef={presenterRef}
        presentation={presentation}
        slide={slide}
        onSlideChange={onSlideChange}
        onExit={onExit}
        onFullscreenChange={setFullscreen}
        autoFullscreen
        fontMap={fontMap}
        renderNotes={
          showNotes
            ? (activeSlide, index) => (
                <PresenterNotes slide={activeSlide} index={index} total={total} />
              )
            : undefined
        }
      />
    </div>
  );
}
