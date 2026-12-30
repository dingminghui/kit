import type { PptxFontMap, PptxPresentation, PptxSlideData } from "@kit/pptx";
import { PptxSlide } from "@kit/pptx";
import { useEffect, useRef, useState } from "react";

const THUMB_WIDTH = 140;

export function SlideThumb({
  slide,
  doc,
  page,
  active,
  go,
  visibleElementIds,
  fontMap,
}: {
  slide: PptxSlideData;
  doc: PptxPresentation;
  page: number;
  active: boolean;
  go: () => void;
  visibleElementIds?: ReadonlySet<string>;
  fontMap?: PptxFontMap;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [inView, setInView] = useState(() => active || typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const scale = THUMB_WIDTH / doc.size.width;
  const thumbHeight = doc.size.height * scale;
  const mounted = inView || active;

  return (
    <button
      ref={ref}
      className="thumb"
      aria-label={"第 " + page + " 页"}
      aria-current={active ? "page" : undefined}
      onClick={go}
    >
      {mounted ? (
        <PptxSlide
          slide={slide}
          slideNumber={page}
          size={doc.size}
          themeColors={doc.themeColors}
          scale={scale}
          interactive={false}
          visibleElementIds={visibleElementIds}
          fontMap={fontMap}
        />
      ) : (
        <div
          data-thumbnail=""
          data-pptx-placeholder=""
          className="bg-muted border-border shrink-0 border"
          style={{ width: THUMB_WIDTH, height: thumbHeight }}
        />
      )}
      <span>第 {page} 页</span>
    </button>
  );
}
