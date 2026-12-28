import { useMemo, useState } from "react";
import type { Cell, Position, Sheet } from "../types.js";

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

export function useExcelSearch(sheet: Sheet, select: (position: Position) => void) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [matches, setMatches] = useState<Cell[]>([]);
  const hits = useMemo(() => new Set(matches), [matches]);
  const count = matches.length;
  function changeQuery(value: string) {
    setQuery(value);
    setIndex(0);
    const next = findMatches(sheet, value);
    setMatches(next);
    if (next.length) select(next[0]);
  }
  function move(step: number) {
    if (!count) return;
    const next = (index + step + count) % count;
    setIndex(next);
    select(matches[next]);
  }
  return {
    query,
    count,
    hits,
    active: matches[index],
    status: count ? `${index + 1} / ${count}` : "0 / 0",
    changeQuery,
    goToNextMatch: () => move(1),
    goToPrevMatch: () => move(-1),
  };
}
