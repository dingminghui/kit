import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type {
  PdfFitMode,
  PdfPageSize,
  PdfRotation,
  PdfViewerProps,
  PdfViewMode,
} from "../types.js";
import { clamp } from "../utils/source.js";

interface ViewportOptions extends Pick<PdfViewerProps, "overscan" | "onPageChange"> {
  page?: number;
  numPages: number;
  viewMode: PdfViewMode;
  rotation: PdfRotation;
  zoom: number;
  fitMode: PdfFitMode;
  /** 测量值更新时重新校正占位高度 */
  sizes: Record<number, PdfPageSize>;
}

/** 连续模式下，子元素顺序与页码一一对应。 */
function sheetTop(root: HTMLElement, page: number) {
  const sheet = root.firstElementChild?.children[page - 1];
  return sheet instanceof HTMLElement ? sheet.offsetTop : 0;
}

/** 每页都保留定位盒，二分定位首个可见页，只遍历视口内的页面。 */
function visiblePages(root: HTMLElement, numPages: number, current: number) {
  const list = root.firstElementChild as HTMLElement;
  const sheets = list.children;
  const top = root.scrollTop - list.offsetTop;
  const bottom = top + root.clientHeight;
  let start = 0;
  let end = numPages - 1;
  while (start < end) {
    const mid = Math.floor((start + end) / 2);
    const sheet = sheets[mid] as HTMLElement;
    if (sheet.offsetTop + sheet.offsetHeight <= top) start = mid + 1;
    else end = mid;
  }
  let best = 0;
  let page = start + 1;
  let last = page;
  for (let i = start; i < numPages; i++) {
    const sheet = sheets[i] as HTMLElement;
    const y = sheet.offsetTop;
    if (y >= bottom) break;
    last = i + 1;
    const height = Math.min(y + sheet.offsetHeight, bottom) - Math.max(top, y);
    if (height > best || (height === best && last === current)) {
      best = height;
      page = last;
    }
  }
  if (root.scrollTop <= 0) page = 1;
  else if (root.scrollTop + root.clientHeight >= root.scrollHeight - 1) page = numPages;
  return { first: start + 1, last, page };
}

/** 同步页码、缩放可用空间和连续模式的渲染区间。 */
export function usePdfViewport({
  page: requested,
  numPages,
  viewMode,
  rotation,
  zoom,
  fitMode,
  sizes,
  overscan = 2,
  onPageChange,
}: ViewportOptions) {
  const viewport = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [local, setPage] = useState(1);
  const page = clamp(Math.trunc(requested ?? local) || 1, 1, numPages);
  const controlled = useRef(requested);
  useLayoutEffect(() => {
    controlled.current = requested;
  }, [requested]);
  const [range, setRange] = useState({ first: 1, last: 1 });
  const current = useRef(1);
  const anchor = useRef(0);
  const scrollTop = useRef(0);
  const changeRef = useRef(onPageChange);
  useLayoutEffect(() => {
    changeRef.current = onPageChange;
  }, [onPageChange]);

  useLayoutEffect(() => {
    const root = viewport.current;
    if (!root) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width: Math.floor(width), height: Math.floor(height) });
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const select = useCallback((next: number) => {
    if (current.current === next) return;
    current.current = next;
    if (controlled.current === undefined) setPage(next);
    changeRef.current?.(next);
  }, []);

  const sync = useCallback(
    (root: HTMLDivElement, scrolling = false) => {
      if (viewMode === "single") return;
      const { first, last, page } = visiblePages(root, numPages, current.current);
      setRange((prev) => (prev.first === first && prev.last === last ? prev : { first, last }));
      if (scrolling && scrollTop.current !== root.scrollTop) select(page);
      scrollTop.current = root.scrollTop;
      anchor.current = sheetTop(root, current.current);
    },
    [numPages, select, viewMode],
  );

  // 直接定位目标占位盒，跳过长距离滚动途中不必要的页面加载。
  const align = useCallback(() => {
    const root = viewport.current;
    if (!root) return;
    root.scrollTop = viewMode === "single" ? 0 : sheetTop(root, current.current);
    sync(root);
  }, [viewMode, sync]);

  const navigate = useCallback(
    (target: number, keepPosition = false) => {
      // 同页切换搜索结果时直接滚向高亮，避免先跳回页首。
      if (keepPosition && target === current.current) return;
      const next = clamp(Math.trunc(target) || 1, 1, numPages);
      if (controlled.current !== undefined && controlled.current !== next) {
        changeRef.current?.(next);
        return;
      }
      select(next);
      align();
    },
    [select, numPages, align],
  );

  useLayoutEffect(() => {
    if (current.current === page) return;
    current.current = page;
    align();
  }, [page, align]);
  useLayoutEffect(align, [align, rotation, zoom, fitMode, size]);

  // 混合纸张尺寸可能改变当前页之前的高度，只补偿差值，保留页内阅读位置。
  useLayoutEffect(() => {
    const root = viewport.current;
    if (!root || viewMode === "single") return;
    const delta = sheetTop(root, current.current) - anchor.current;
    // 无位移时写入 scrollTop 也会中断浏览器正在执行的平滑滚动。
    if (delta) root.scrollTop += delta;
    sync(root, !delta);
  }, [sizes, sync, viewMode]);

  useLayoutEffect(() => {
    const root = viewport.current;
    if (!root || viewMode === "single") return;
    let frame = 0;
    function onScroll() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (root) sync(root, true);
      });
    }
    root.addEventListener("scroll", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("scroll", onScroll);
    };
  }, [sync, viewMode]);

  const extra = Number.isFinite(overscan) ? Math.max(0, Math.floor(overscan)) : 2;
  return {
    viewport,
    size,
    page,
    navigate,
    renderStart: Math.max(1, range.first - extra),
    renderEnd: Math.min(numPages, range.last + extra),
  };
}
