import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PptxSearchState, PptxViewMode } from "../types.js";
import { findMatches, highlightMatches } from "../utils/search.js";
import { shouldMountSlide } from "../utils/virtual.js";
import type { usePptxViewport } from "./usePptxViewport.js";

function isSlideMounted(
  targetSlide: number | undefined,
  viewMode: PptxViewMode,
  slide: number,
  visibleRange: { start: number; end: number },
): boolean {
  if (targetSlide === undefined) return false;
  if (viewMode === "single") return slide === targetSlide;
  return shouldMountSlide(targetSlide, visibleRange, slide);
}

export function usePptxSearch(
  slideTexts: string[],
  searchQuery: string,
  viewMode: PptxViewMode,
  { viewport, slide, visibleRange, navigate }: ReturnType<typeof usePptxViewport>,
  controlledIndex?: number,
) {
  const [query, setQuery] = useState(searchQuery);
  const [selection, setSelection] = useState({ index: 0 });
  const keyword = query.trim();
  const matches = useMemo(() => findMatches(slideTexts, keyword), [slideTexts, keyword]);
  const count = matches.length;
  const activeIndex =
    count > 0
      ? Math.max(0, Math.min(count - 1, Math.trunc(controlledIndex ?? selection.index) || 0))
      : 0;
  const active = matches[activeIndex];
  const mountKey =
    viewMode === "single" ? `s:${slide}` : `c:${visibleRange.start}-${visibleRange.end}:${slide}`;
  const isTargetMounted = isSlideMounted(active?.slideNumber, viewMode, slide, visibleRange);
  const highlights = useRef<HTMLElement[][]>([]);
  const pending = useRef(!!searchQuery.trim());
  const previousQuery = useRef(searchQuery);
  const previousControlled = useRef(controlledIndex);

  useLayoutEffect(() => {
    if (previousControlled.current === controlledIndex) return;
    previousControlled.current = controlledIndex;
    if (controlledIndex !== undefined && count > 0) pending.current = true;
  }, [controlledIndex, count]);

  useLayoutEffect(() => {
    const root = viewport.current;
    if (!root || !matches.length) return;
    const result = highlightMatches(root, slideTexts, matches);
    highlights.current = result.marks;
    return () => {
      result.clear();
      highlights.current = [];
    };
  }, [viewport, slideTexts, matches, mountKey]);

  useLayoutEffect(() => {
    if (!active) return;
    const marks = highlights.current[activeIndex] ?? [];
    for (const mark of marks) mark.dataset.active = "true";
    if (pending.current) {
      // 目标页尚未挂载时先切页触发挂载，下一帧再定位到具体高亮节点。
      pending.current = !isTargetMounted;
      navigate(active.slideNumber, marks[0]);
    }
    return () => {
      for (const mark of marks) delete mark.dataset.active;
    };
  }, [active, activeIndex, selection, navigate, mountKey, isTargetMounted]);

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
  function goToMatch(target: number) {
    if (!count) return;
    pending.current = true;
    const next = ((Math.trunc(target) % count) + count) % count;
    setSelection({ index: next });
  }
  function move(step: number) {
    goToMatch(activeIndex + step);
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
  return {
    state,
    clearSearch,
    goToMatch,
    goToPrevMatch: () => move(-1),
    goToNextMatch: () => move(1),
  };
}
