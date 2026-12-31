import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { PptxSize, PptxViewerProps } from "../types.js";
import { clamp } from "../utils/source.js";
import {
  DEFAULT_VIEWER_OVERSCAN,
  getVisibleSlideRange,
  type VirtualRange,
} from "../utils/virtual.js";
import { useLatest } from "./useLatest.js";
import { usePptxScale } from "./usePptxScale.js";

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

function measureSlideGap(root: HTMLElement, slideHeight: number): number {
  const container = root.firstElementChild;
  if (!container) return 0;
  const pages = container.children;
  if (pages.length >= 2) {
    const step = pages[1].getBoundingClientRect().top - pages[0].getBoundingClientRect().top;
    if (step > 0) return Math.max(0, step - slideHeight);
  }
  if (typeof getComputedStyle === "function") {
    const gap = Number.parseFloat(getComputedStyle(container).rowGap);
    if (Number.isFinite(gap) && gap > 0) return gap;
  }
  return 0;
}

export function usePptxViewport(props: PptxViewerProps, size: PptxSize, numSlides: number) {
  const { viewMode = "continuous", slide: controlled, overscan = DEFAULT_VIEWER_OVERSCAN } = props;
  const { viewport, scale } = usePptxScale(size, props);
  const [local, setLocal] = useState(1);
  const slide = clamp(Math.round(controlled ?? local), 1, Math.max(1, numSlides));
  const [visibleRange, setVisibleRange] = useState<VirtualRange>(() =>
    getVisibleSlideRange({
      count: numSlides,
      scrollTop: 0,
      viewportHeight: 0,
      slideHeight: size.height * scale,
      overscan,
    }),
  );
  const current = useRef(slide);
  const slideRef = useLatest(slide);
  const scrolled = useRef<number | null>(null);
  const destination = useRef<number | null>(null);
  const onChange = useLatest(props.onSlideChange);

  const updateVisibleRange = useCallback(() => {
    if (!numSlides || viewMode === "single") return;
    const root = viewport.current;
    const slideHeight = size.height * scale;
    const next = getVisibleSlideRange({
      count: numSlides,
      scrollTop: root?.scrollTop ?? 0,
      viewportHeight: root?.clientHeight ?? 0,
      slideHeight,
      gap: root ? measureSlideGap(root, slideHeight) : 0,
      overscan,
    });
    setVisibleRange((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
  }, [numSlides, viewMode, viewport, size.height, scale, overscan]);

  const select = useCallback(
    (next: number) => {
      if (next === current.current) return;
      if (controlled === undefined) {
        current.current = next;
        setLocal(next);
      }
      onChange.current?.(next);
    },
    [controlled, onChange],
  );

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
      root.scrollTo?.({ top, left, behavior: smooth ? "smooth" : "instant" });
      if (!smooth) updateVisibleRange();
    },
    [viewMode, viewport, updateVisibleRange],
  );

  const navigate = useCallback(
    (target: number, match?: HTMLElement) => {
      if (!numSlides) return;
      const next = clamp(Math.round(target), 1, numSlides);
      select(next);
      if (current.current !== next) return;
      align(viewMode === "continuous" || !!match, match);
    },
    [numSlides, viewMode, select, align],
  );

  useLayoutEffect(() => {
    const active = slideRef.current;
    current.current = active;
    if (!numSlides) return;
    if (scrolled.current !== active) align(false);
    scrolled.current = null;
  }, [align, scale, numSlides, controlled, slideRef]);

  useLayoutEffect(() => {
    if (!numSlides || viewMode === "single") return;
    updateVisibleRange();
    const root = viewport.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateVisibleRange);
    observer.observe(root);
    return () => observer.disconnect();
  }, [numSlides, viewMode, viewport, updateVisibleRange]);

  useLayoutEffect(() => {
    const root = viewport.current;
    if (!root || !numSlides || viewMode === "single") return;
    let frame = 0;
    function interrupt() {
      destination.current = null;
    }
    function scroll() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!root) return;
        updateVisibleRange();
        // 平滑跳转期间保留目标页，避免工具栏与缩略图逐页闪动。
        if (destination.current !== null) {
          if (Math.abs(root.scrollTop - destination.current) < 1) interrupt();
          return;
        }
        const next = centeredSlide(root, numSlides);
        if (controlled !== undefined && next !== current.current) scrolled.current = next;
        select(next);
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
  }, [numSlides, select, viewMode, controlled, viewport, updateVisibleRange]);

  const effectiveRange: VirtualRange =
    viewMode === "single" ? { start: slide, end: slide } : visibleRange;

  return {
    viewport,
    scale,
    slide: Math.min(slide, numSlides),
    visibleRange: effectiveRange,
    navigate,
    goPrev: () => navigate(current.current - 1),
    goNext: () => navigate(current.current + 1),
  };
}
