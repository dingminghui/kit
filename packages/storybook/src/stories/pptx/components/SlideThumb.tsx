import type { PptxPresentation, PptxSlideData } from "@kit/pptx";
import { PptxSlide } from "@kit/pptx";
import { useEffect, useRef } from "react";
export function SlideThumb({
  slide,
  doc,
  page,
  active,
  go,
  visibleElementIds,
}: {
  slide: PptxSlideData;
  doc: PptxPresentation;
  page: number;
  active: boolean;
  go: () => void;
  visibleElementIds?: ReadonlySet<string>;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest" });
  }, [active]);
  return (
    <button
      ref={ref}
      className="thumb"
      aria-label={"第 " + page + " 页"}
      aria-current={active ? "page" : undefined}
      onClick={go}
    >
      <PptxSlide
        slide={slide}
        slideNumber={page}
        size={doc.size}
        themeColors={doc.themeColors}
        scale={140 / doc.size.width}
        interactive={false}
        visibleElementIds={visibleElementIds}
      />
      <span>第 {page} 页</span>
    </button>
  );
}
