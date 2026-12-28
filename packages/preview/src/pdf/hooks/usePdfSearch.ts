import type { PDFDocumentProxy } from "pdfjs-dist";
import type { RefObject } from "react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PdfMatch } from "../utils/search.js";
import { indexPage, searchPages } from "../utils/search.js";

function formatSearchStatus(options: {
  keyword: string;
  failed: boolean;
  result: ReturnType<typeof searchPages> | undefined;
  count: number;
  activeMatchIndex: number;
}): string {
  const { keyword, failed, result, count, activeMatchIndex } = options;
  if (!keyword) return "";
  if (failed) return "索引失败";
  if (!result) return "正在索引...";
  if (!result.hasText) return "无可检索文本";
  if (count === 0) return "无匹配结果";
  return `${activeMatchIndex + 1} / ${count}`;
}

/** 按文档缓存索引任务，连续输入时复用已加载和正在加载的页面。 */
export function usePdfSearch(
  pdf: PDFDocumentProxy,
  navigate: (page: number, keepPosition?: boolean) => void,
  viewport: RefObject<HTMLDivElement | null>,
) {
  const cache = useMemo(() => new Map<number, Promise<ReturnType<typeof indexPage>>>(), [pdf]);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<ReturnType<typeof searchPages>>();
  const [failed, setFailed] = useState(false);
  const [activeMatchIndex, setActive] = useState(0);
  const keyword = query.trim();

  function changeQuery(value: string) {
    setQuery(value);
    if (value.trim() !== keyword) {
      setResult(undefined);
      setFailed(false);
      setActive(0);
    }
  }

  useEffect(() => {
    if (!keyword) return;
    let cancelled = false;
    async function search() {
      const pages = [];
      // 顺序提取以限制长文档的并发占用，切换关键词或卸载时停止请求后续页。
      for (let n = 1; n <= pdf.numPages; n++) {
        let task = cache.get(n);
        if (!task) {
          task = pdf
            .getPage(n)
            .then((page) => page.getTextContent())
            .then(indexPage);
          cache.set(n, task);
        }
        try {
          pages.push(await task);
        } catch {
          cache.delete(n);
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
  }, [cache, pdf, keyword]);

  const count = result?.matches.length ?? 0;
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
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    },
    [viewport],
  );

  function move(step: number) {
    if (count === 1 && active) {
      pending.current = active;
      navigate(active.pageNumber, true);
      reveal(active);
    } else if (count) setActive((index) => (index + step + count) % count);
  }
  return {
    query,
    changeQuery,
    count,
    activeMatchIndex,
    active,
    highlights: result?.highlights,
    reveal,
    status: formatSearchStatus({ keyword, failed, result, count, activeMatchIndex }),
    goToNextMatch: () => move(1),
    goToPrevMatch: () => move(-1),
  };
}
