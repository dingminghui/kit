import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { PptxFitMode, PptxSize, PptxViewMode } from "../types.js";
import { clamp, getSlideScale } from "../utils/source.js";

interface ViewportOptions {
  numSlides: number;
  size: PptxSize;
  fitMode: PptxFitMode;
  zoom: number;
  minScale: number;
  maxScale: number;
  viewMode: PptxViewMode;
  onSlideChange?: (slide: number) => void;
}

function centeredSlide(root: HTMLElement, count: number) {
  if (root.scrollTop <= 0 || count === 1) return 1;
  if (root.scrollTop + root.clientHeight >= root.scrollHeight - 1) return count;
  // 同一文稿的所有页面等高，按相邻占位盒的间距直接计算中心页。
  const pages = root.firstElementChild?.children;
  if (!pages || pages.length < 2) return 1;
  const first = pages[0].getBoundingClientRect();
  const step = pages[1].getBoundingClientRect().top - first.top;
  if (step <= 0) return 1;
  const center = root.getBoundingClientRect().top + root.clientHeight / 2;
  return clamp(1 + Math.round((center - first.top - first.height / 2) / step), 1, count);
}

export function usePptxViewport({
  numSlides,
  size,
  viewMode,
  fitMode,
  zoom,
  minScale,
  maxScale,
  onSlideChange,
}: ViewportOptions) {
  const viewport = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState({ width: 0, height: 0 });
  const [slide, setSlide] = useState(1);
  const current = useRef(1);
  const destination = useRef<number | null>(null);
  const onChange = useRef(onSlideChange);
  const scale = getSlideScale(size, available, fitMode, zoom, minScale, maxScale);

  useLayoutEffect(() => {
    onChange.current = onSlideChange;
  }, [onSlideChange]);

  useLayoutEffect(() => {
    const root = viewport.current;
    if (!root) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setAvailable({ width: Math.floor(width), height: Math.floor(height) });
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const select = useCallback((next: number) => {
    if (current.current === next) return;
    current.current = next;
    setSlide(next);
    onChange.current?.(next);
  }, []);

  const align = useCallback(
    (smooth: boolean, match?: HTMLElement) => {
      const root = viewport.current;
      if (!root) return;
      const single = viewMode === "single";
      const target =
        match ?? root.querySelector<HTMLElement>(`[data-pptx-slide="${current.current}"]`);
      let top = 0;
      let left = 0;
      if (target && (!single || match)) {
        const bounds = root.getBoundingClientRect();
        const rect = target.getBoundingClientRect();
        const space = (root.clientHeight - rect.height) / 2;
        top = root.scrollTop + rect.top - bounds.top - Math.max(0, space);
        if (match)
          left = root.scrollLeft + rect.left - bounds.left + (rect.width - root.clientWidth) / 2;
      }
      top = clamp(top, 0, Math.max(0, root.scrollHeight - root.clientHeight));
      destination.current = !single && Math.abs(root.scrollTop - top) >= 1 ? top : null;
      root.scrollTo({ top, left, behavior: smooth ? "smooth" : "instant" });
    },
    [viewMode],
  );

  const navigate = useCallback(
    (target: number, match?: HTMLElement) => {
      select(clamp(Math.round(target), 1, numSlides));
      align(viewMode === "continuous" || !!match, match);
    },
    [numSlides, viewMode, select, align],
  );

  useLayoutEffect(() => {
    if (current.current > numSlides) select(numSlides);
    align(false);
  }, [align, scale, numSlides, select]);

  useLayoutEffect(() => {
    const root = viewport.current;
    if (!root || viewMode === "single") return;
    let frame = 0;
    function interrupt() {
      destination.current = null;
    }
    function scroll() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!root) return;
        // 平滑跳转期间保留目标页，避免工具栏与缩略图逐页闪动。
        if (destination.current !== null) {
          if (Math.abs(root.scrollTop - destination.current) < 1) interrupt();
          return;
        }
        select(centeredSlide(root, numSlides));
      });
    }
    root.addEventListener("scroll", scroll);
    const interactions = ["wheel", "touchstart", "pointerdown", "keydown"];
    for (const event of interactions) root.addEventListener(event, interrupt);
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("scroll", scroll);
      for (const event of interactions) root.removeEventListener(event, interrupt);
    };
  }, [numSlides, select, viewMode]);

  return {
    viewport,
    scale,
    slide: Math.min(slide, numSlides),
    navigate,
    goPrev: () => navigate(current.current - 1),
    goNext: () => navigate(current.current + 1),
  };
}
