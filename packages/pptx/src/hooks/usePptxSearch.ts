import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PptxSearchState, PptxViewMode } from "../types.js";
import { findMatches, highlightMatches } from "../utils/search.js";
import type { usePptxViewport } from "./usePptxViewport.js";

export function usePptxSearch(
  slideTexts: string[],
  searchQuery: string,
  viewMode: PptxViewMode,
  { viewport, slide, navigate }: ReturnType<typeof usePptxViewport>,
) {
  const [query, setQuery] = useState(searchQuery);
  const [selection, setSelection] = useState({ index: 0 });
  const keyword = query.trim();
  const matches = useMemo(() => findMatches(slideTexts, keyword), [slideTexts, keyword]);
  const count = matches.length;
  const activeIndex = Math.max(0, Math.min(selection.index, count - 1));
  const active = matches[activeIndex];
  const mountedSlide = viewMode === "single" ? slide : 0;
  const highlights = useRef<HTMLElement[][]>([]);
  const pending = useRef(!!searchQuery.trim());
  const previousQuery = useRef(searchQuery);

  useLayoutEffect(() => {
    const root = viewport.current;
    if (!root || !matches.length) return;
    const result = highlightMatches(root, slideTexts, matches);
    highlights.current = result.marks;
    return () => {
      result.clear();
      highlights.current = [];
    };
  }, [viewport, slideTexts, matches, mountedSlide]);

  useLayoutEffect(() => {
    if (!active) return;
    const marks = highlights.current[activeIndex] ?? [];
    for (const mark of marks) mark.dataset.active = "true";
    if (pending.current) {
      // 单页模式先切页，目标页挂载后再定位到具体文字。
      pending.current = mountedSlide !== 0 && mountedSlide !== active.slideNumber;
      navigate(active.slideNumber, marks[0]);
    }
    return () => {
      for (const mark of marks) delete mark.dataset.active;
    };
  }, [active, activeIndex, selection, navigate, mountedSlide]);

  useLayoutEffect(() => {
    if (previousQuery.current === searchQuery) return;
    previousQuery.current = searchQuery;
    setQuery(searchQuery);
    pending.current = !!searchQuery.trim();
    setSelection({ index: 0 });
  }, [searchQuery]);
  function clearSearch() {
    setQuery("");
    pending.current = false;
    setSelection({ index: 0 });
  }
  function move(step: number) {
    if (!count) return;
    pending.current = true;
    setSelection({ index: (activeIndex + step + count) % count });
  }
  let status = "";
  if (count) status = `${activeIndex + 1} / ${count}`;
  else if (keyword) status = "无匹配";
  const state = useMemo<PptxSearchState>(
    () => ({
      query,
      matches,
      count,
      activeMatchIndex: activeIndex,
      status,
    }),
    [query, matches, count, activeIndex, status],
  );
  return { state, clearSearch, goToPrevMatch: () => move(-1), goToNextMatch: () => move(1) };
}
