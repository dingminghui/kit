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
  { searchQuery: query = "", onSearchStateChange }: ExcelViewerProps,
) {
  const matches = useMemo(() => findMatches(sheet, query.trim()), [sheet, query]);
  const hits = useMemo(() => new Set(matches), [matches]);
  const [current, setCurrent] = useState({ matches, index: 0 });
  const index = current.matches === matches ? current.index : 0;
  const count = matches.length;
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
  function move(step: number) {
    if (count === 1) select(matches[0]);
    if (count > 1)
      setCurrent((value) => ({
        matches,
        index: ((value.matches === matches ? value.index : 0) + step + count) % count,
      }));
  }
  return { hits, active, clearSearch, searchNext: () => move(1), searchPrev: () => move(-1) };
}
