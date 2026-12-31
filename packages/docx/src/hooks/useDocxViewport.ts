import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { DocxLayout, DocxViewerProps } from "../types.js";
import { clamp } from "../utils/source.js";

function visiblePage(root: HTMLElement, pages: HTMLElement[]) {
  if (root.scrollTop <= 0) return 1;
  if (root.scrollTop + root.clientHeight >= root.scrollHeight - 1) return pages.length;
  const center = root.getBoundingClientRect().top + root.clientHeight / 2;
  let low = 0;
  let high = pages.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (pages[middle].getBoundingClientRect().bottom < center) low = middle + 1;
    else high = middle;
  }
  return low + 1;
}

export function useDocxViewport(
  layout: DocxLayout | undefined,
  {
    page: requested,
    scale: zoom,
    fitMode = zoom === undefined ? "auto" : "custom",
    onScaleChange,
    minScale = 0.25,
    maxScale = 3,
    onPageChange,
  }: DocxViewerProps,
) {
  const viewport = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const current = useRef(1);
  const scrollTop = useRef(0);
  const changeRef = useRef(onPageChange);
  const scaleRef = useRef(onScaleChange);
  const pending = useRef<{ element: HTMLElement; center: boolean } | null>(null);
  const pages = layout?.pages;
  const naturalWidth = layout?.width;
  let ratio = zoom ?? 1;
  if (fitMode !== "custom" && width && naturalWidth) {
    ratio = width / naturalWidth;
    if (fitMode === "auto") ratio = Math.min(1, ratio);
  }
  const scale = clamp(ratio, minScale, maxScale);
  const previousScale = useRef(scale);

  useLayoutEffect(() => {
    changeRef.current = onPageChange;
    scaleRef.current = onScaleChange;
  }, [onPageChange, onScaleChange]);
  const hasWidth = width > 0;
  useLayoutEffect(() => {
    if (pages && hasWidth) scaleRef.current?.(scale);
  }, [pages, scale, hasWidth]);

  const select = useCallback((value: number) => {
    if (current.current === value) return;
    current.current = value;

    changeRef.current?.(value);
  }, []);

  useLayoutEffect(() => {
    const root = viewport.current;
    if (!root) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const root = viewport.current;
    if (!root || !pages) return;
    // 记录上次实际位置，避免缩小时浏览器提前截断 scrollTop 导致阅读位置跳动。
    root.scrollTop = (scrollTop.current * scale) / previousScale.current;
    scrollTop.current = root.scrollTop;
    previousScale.current = scale;

    function update() {
      if (!root || !pages || root.scrollTop === scrollTop.current) return;
      scrollTop.current = root.scrollTop;
      select(visiblePage(root, pages));
    }
    root.addEventListener("scroll", update);
    return () => root.removeEventListener("scroll", update);
  }, [pages, scale, select]);

  const scroll = useCallback((target: HTMLElement, center = false) => {
    const root = viewport.current;
    if (!root) return;
    const bounds = root.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    const offset = center
      ? (root.clientHeight - rect.height) / 2
      : parseFloat(getComputedStyle(root).paddingTop);
    root.scrollTop += rect.top - bounds.top - offset;
    if (center || rect.left < bounds.left || rect.left > bounds.right) {
      root.scrollLeft += rect.left - bounds.left + (rect.width - root.clientWidth) / 2;
    }
    scrollTop.current = root.scrollTop;
  }, []);

  const previousPages = useRef<HTMLElement[] | undefined>(undefined);
  const controlled = useRef(requested);
  useLayoutEffect(() => {
    controlled.current = requested;
    if (!pages) {
      pending.current = null;
      previousPages.current = undefined;
      return;
    }
    const page = clamp(Math.trunc(requested ?? 1) || 1, 1, pages.length);
    const next = pending.current;
    pending.current = null;
    if (current.current === page && !next && pages === previousPages.current) return;
    previousPages.current = pages;
    current.current = page;
    if (next && pages[page - 1].contains(next.element)) scroll(next.element, next.center);
    else scroll(pages[page - 1]);
  }, [requested, pages, scroll]);

  const reveal = useCallback(
    (element: HTMLElement, center = false) => {
      const sheet = element.closest<HTMLElement>("section.docx");
      if (!pages || !sheet) return;
      const page = pages.indexOf(sheet) + 1;
      if (!page) return;
      if (controlled.current !== undefined && controlled.current !== page) {
        pending.current = { element, center };
        changeRef.current?.(page);
        return;
      }
      scroll(element, center);
      select(page);
    },
    [pages, scroll, select],
  );

  function navigate(value: number) {
    if (pages) reveal(pages[clamp(Math.trunc(value) || 1, 1, pages.length) - 1]);
  }
  return { viewport, scale, navigate, reveal };
}
