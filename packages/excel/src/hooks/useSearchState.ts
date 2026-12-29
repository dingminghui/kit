import { useEffect } from "react";
import type { ExcelSearchState } from "../types.js";
import { useLatest } from "./useLatest.js";

export function useSearchState(
  query: string,
  count: number,
  index: number,
  status: ExcelSearchState["status"],
  onChange?: (state: ExcelSearchState) => void,
) {
  const listener = useLatest(onChange);
  const activeIndex = count ? index : -1;
  useEffect(() => {
    listener.current?.({ query, count, activeIndex, status });
  }, [query, count, activeIndex, status, listener]);
  return () => {
    if (query) listener.current?.({ query: "", count: 0, activeIndex: -1, status: "idle" });
  };
}
