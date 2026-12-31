import type { PDFDocumentProxy } from "pdfjs-dist";
import type { RefObject } from "react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PdfSearchState, PdfViewerProps } from "../types.js";
import type { PdfMatch } from "../utils/search.js";
import { indexPage, searchPages } from "../utils/search.js";
import { useSearchState } from "./useSearchState.js";

const pageIndexCache = new WeakMap<
  PDFDocumentProxy,
  Map<number, Promise<ReturnType<typeof indexPage>>>
>();

/** 按文档缓存索引任务，连续输入时复用已加载和正在加载的页面。 */
export function usePdfSearch(
  {
    searchQuery: query = "",
    activeMatchIndex: controlledIndex,
    onSearchStateChange,
  }: PdfViewerProps,
  pdf: PDFDocumentProxy,
  navigate: (page: number, keepPosition?: boolean) => void,
  viewport: RefObject<HTMLDivElement | null>,
) {
  const [result, setResult] = useState<ReturnType<typeof searchPages>>();
  const [failed, setFailed] = useState(false);
  const [localIndex, setActive] = useState(0);
  const keyword = query.trim();

  const [previous, setPrevious] = useState(keyword);
  if (previous !== keyword) {
    setPrevious(keyword);
    setResult(undefined);
    setActive(0);
    setFailed(false);
  }

  useEffect(() => {
    if (!keyword) return;
    let cancelled = false;
    let cache = pageIndexCache.get(pdf);
    if (!cache) {
      cache = new Map();
      pageIndexCache.set(pdf, cache);
    }
    const docCache = cache;
    async function search() {
      const pages = [];
      // 顺序提取以限制长文档的并发占用，切换关键词或卸载时停止请求后续页。
      for (let n = 1; n <= pdf.numPages; n++) {
        let task = docCache.get(n);
        if (!task) {
          task = pdf
            .getPage(n)
            .then((page) => page.getTextContent())
            .then(indexPage);
          docCache.set(n, task);
        }
        try {
          pages.push(await task);
        } catch {
          docCache.delete(n);
          if (!cancelled) setFailed(true);
          return;
        }
        if (cancelled) return;
      }
      setResult(searchPages(pages, keyword));
    }
    const timer = window.setTimeout(() => void search(), 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pdf, keyword]);

  const count = result?.matches.length ?? 0;
  const activeMatchIndex =
    count > 0
      ? Math.max(0, Math.min(count - 1, Math.trunc(controlledIndex ?? localIndex) || 0))
      : 0;
  const active = result?.matches[activeMatchIndex];
  const pending = useRef<PdfMatch | undefined>(undefined);

  // 跳页和文本层绘制是两个独立阶段，过期回调不能打断新的定位或手动滚动。
  useLayoutEffect(() => {
    pending.current = active;
    if (active) navigate(active.pageNumber, true);
  }, [active, navigate]);
  const reveal = useCallback(
    (match: PdfMatch) => {
      const root = viewport.current;
      if (!root || pending.current !== match) return;
      const mark = root.querySelector(
        `[data-sheet="${match.pageNumber}"] [data-pdf-active-match="true"]`,
      );
      if (!mark) return;
      pending.current = undefined;
      const bounds = root.getBoundingClientRect();
      const rect = mark.getBoundingClientRect();
      root.scrollTo({
        top: root.scrollTop + rect.top - bounds.top + (rect.height - root.clientHeight) / 2,
        left: root.scrollLeft + rect.left - bounds.left + (rect.width - root.clientWidth) / 2,
        behavior: "instant",
      });
    },
    [viewport],
  );

  function goToMatch(index: number) {
    if (!count) return;
    const next = ((Math.trunc(index) % count) + count) % count;
    if (next === activeMatchIndex && active) {
      pending.current = active;
      navigate(active.pageNumber, true);
      reveal(active);
      return;
    }
    if (controlledIndex === undefined) setActive(next);
    else
      onSearchStateChange?.({
        query,
        count,
        activeIndex: next,
        status: "ready",
      });
  }
  function move(step: number) {
    goToMatch(activeMatchIndex + step);
  }
  let status: PdfSearchState["status"] = "idle";
  if (failed) status = "error";
  else if (keyword) status = result ? "ready" : "searching";
  const clearSearch = useSearchState(query, count, activeMatchIndex, status, onSearchStateChange);
  return {
    active,
    highlights: result?.highlights,
    reveal,
    clearSearch,
    goToMatch,
    searchNext: () => move(1),
    searchPrev: () => move(-1),
  };
}
