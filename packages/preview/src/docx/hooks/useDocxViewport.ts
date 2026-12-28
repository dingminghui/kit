import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { DocxLayout, DocxPreviewProps } from "../types.js";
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
    defaultFitMode = "auto",
    defaultScale = 1,
    minScale = 0.25,
    maxScale = 3,
    onPageChange,
  }: DocxPreviewProps,
) {
  const viewport = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [fitMode, setFitMode] = useState(defaultFitMode);
  const [zoom, setZoom] = useState(defaultScale);
  const [page, setPage] = useState(1);
  const current = useRef(1);
  const scrollTop = useRef(0);
  const changeRef = useRef(onPageChange);
  const pages = layout?.pages;
  const naturalWidth = layout?.width;
  let ratio = zoom;
  if (fitMode !== "custom" && width && naturalWidth) {
    ratio = width / naturalWidth;
    if (fitMode === "auto") ratio = Math.min(1, ratio);
  }
  const scale = clamp(ratio, minScale, maxScale);
  const previousScale = useRef(scale);

  useLayoutEffect(() => {
    changeRef.current = onPageChange;
  }, [onPageChange]);

  const select = useCallback((value: number) => {
    if (current.current === value) return;
    current.current = value;
    setPage(value);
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

  const reveal = useCallback(
    (target: HTMLElement, center = false) => {
      const root = viewport.current;
      if (!root || !pages) return;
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
      const sheet = target.closest<HTMLElement>("section.docx");
      if (!sheet) return;
      const index = pages.indexOf(sheet);
      if (index >= 0) select(index + 1);
    },
    [pages, select],
  );

  function navigate(value: number) {
    if (pages) reveal(pages[clamp(value, 1, pages.length) - 1]);
  }

  function onZoom(value: number) {
    setFitMode("custom");
    setZoom(clamp(value, minScale, maxScale));
  }

  return {
    viewport,
    page,
    scale,
    minScale,
    maxScale,
    fitMode,
    setFitMode,
    onZoom,
    navigate,
    reveal,
  };
}
