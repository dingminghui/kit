import { useLayoutEffect, useMemo, useState } from "react";
import type { Cell, ExcelViewerProps, Position, Sheet } from "../types.js";
import { useSearchState } from "./useSearchState.js";

function findMatches(sheet: Sheet, query: string) {
  const matches: Cell[] = [];
  const needle = query.toLowerCase();
  if (!needle) return matches;
  sheet.rows.forEach((row, index) => {
    row.cells.forEach((cell, col) => {
      if (cell.row === index && cell.col === col && cell.text.toLowerCase().includes(needle))
        matches.push(cell);
    });
  });
  return matches;
}

export function useExcelSearch(
  sheet: Sheet,
  select: (value: Position) => void,
  {
    searchQuery: query = "",
    activeMatchIndex: controlledIndex,
    onSearchStateChange,
  }: ExcelViewerProps,
) {
  const matches = useMemo(() => findMatches(sheet, query.trim()), [sheet, query]);
  const hits = useMemo(() => new Set(matches), [matches]);
  const [current, setCurrent] = useState({ matches, index: 0 });
  const localIndex = current.matches === matches ? current.index : 0;
  const count = matches.length;
  const index =
    count > 0
      ? Math.max(0, Math.min(count - 1, Math.trunc(controlledIndex ?? localIndex) || 0))
      : 0;
  const active = matches[index];
  useLayoutEffect(() => {
    if (active) select(active);
  }, [matches, active, select]);
  const clearSearch = useSearchState(
    query,
    count,
    index,
    query.trim() ? "ready" : "idle",
    onSearchStateChange,
  );
  function goToMatch(target: number) {
    if (!count) return;
    const next = ((Math.trunc(target) % count) + count) % count;
    if (next === index && active) {
      select(active);
      return;
    }
    if (controlledIndex === undefined) setCurrent({ matches, index: next });
    else
      onSearchStateChange?.({
        query,
        count,
        activeIndex: next,
        status: query.trim() ? "ready" : "idle",
      });
  }
  function move(step: number) {
    goToMatch(index + step);
  }
  return {
    hits,
    active,
    clearSearch,
    goToMatch,
    searchNext: () => move(1),
    searchPrev: () => move(-1),
  };
}
