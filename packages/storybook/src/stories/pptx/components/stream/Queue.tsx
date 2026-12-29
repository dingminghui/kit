import { RefreshCw, Sparkles } from "lucide-react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import type { useGeneration } from "../../hooks/useGeneration.js";
import { pageId } from "../../utils/deck.js";
import { SlideThumb } from "../SlideThumb.js";

export function Queue({ generation }: { generation: ReturnType<typeof useGeneration> }) {
  const { editor, stream, reveal, retry, regenerate, selectSlideManually } = generation;
  return (
    <aside className="rail">
      <h2 className="caption">
        页面进度 {editor.numSlides} / {stream.totalSlides}
      </h2>
      {Array.from({ length: stream.totalSlides }, (_, i) => {
        const page = i + 1;
        const id = pageId(page);
        const slide = editor.presentation.slides.find((s) => s.slideId === id);
        if (slide) {
          const isCurrentRevealing = editor.activeSlideId === id && reveal.isPlaying;
          return (
            <div className="mb-2 text-center" key={id}>
              <SlideThumb
                slide={slide}
                doc={editor.presentation}
                page={page}
                active={editor.activeSlideId === id}
                go={() => selectSlideManually(id)}
                visibleElementIds={isCurrentRevealing ? reveal.visibleElementIds : undefined}
              />
              {isCurrentRevealing ? (
                <span className="text-primary inline-block py-1 text-[11px]">
                  绘制中 {reveal.step}/{reveal.totalSteps}
                </span>
              ) : (
                <ToolbarButton
                  className="text-xs text-primary"
                  icon={Sparkles}
                  label={"第 " + page + " 页 AI 重生成"}
                  onClick={() => regenerate(page)}
                >
                  AI 重生成
                </ToolbarButton>
              )}
            </div>
          );
        }
        const error = stream.failedSlides[i];
        if (error)
          return (
            <div className="mb-3 rounded-md bg-muted p-3 text-center text-xs" key={id}>
              <p className="text-danger">
                第 {page} 页 · {error}
              </p>
              <ToolbarButton
                className="mt-1"
                icon={RefreshCw}
                label={`重试第 ${page} 页`}
                onClick={() => retry(i)}
              >
                重试
              </ToolbarButton>
            </div>
          );
        return (
          <div
            key={id}
            className="mb-3 grid aspect-video place-items-center rounded-md bg-muted text-xs text-secondary motion-safe:animate-pulse"
          >
            第 {page} 页 · 生成中
          </div>
        );
      })}
    </aside>
  );
}
