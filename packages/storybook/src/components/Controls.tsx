import { ChevronLeft, ChevronRight, Minus, Plus, Search } from "lucide-react";
import type { RefObject } from "react";
import { useState } from "react";
import { ToolbarButton } from "./ui/ToolbarButton.js";

export function Zoom({
  scale,
  change,
  min = 0.25,
  max = 3,
}: {
  scale: number;
  change: (value: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <div className="cluster">
      <ToolbarButton
        icon={Minus}
        label="缩小"
        disabled={scale <= min}
        onClick={() => change(Math.max(min, scale - 0.1))}
      />
      <output className="w-12 text-center">{Math.round(scale * 100)}%</output>
      <ToolbarButton
        icon={Plus}
        label="放大"
        disabled={scale >= max}
        onClick={() => change(Math.min(max, scale + 0.1))}
      />
    </div>
  );
}

export function Pager({
  page,
  count,
  go,
}: {
  page: number;
  count: number;
  go: (page: number) => void;
}) {
  return (
    <div className="cluster">
      <ToolbarButton
        label="上一页"
        icon={ChevronLeft}
        disabled={page <= 1}
        onClick={() => go(page - 1)}
      />
      <span>
        {page} / {count || "…"}
      </span>
      <ToolbarButton
        label="下一页"
        icon={ChevronRight}
        disabled={page >= count}
        onClick={() => go(page + 1)}
      />
    </div>
  );
}

type SearchState = {
  count: number;
  status: string;
  activeIndex?: number;
  activeMatchIndex?: number;
};
type SearchHandle = { searchNext(): void; searchPrev(): void };
export function useSearch(viewer: RefObject<SearchHandle | null>) {
  const [query, setQuery] = useState("");
  const [result, onSearchStateChange] = useState<SearchState>({ count: 0, status: "idle" });
  const index = result.count ? (result.activeIndex ?? result.activeMatchIndex ?? -1) : -1;
  const prev = () => viewer.current?.searchPrev();
  const next = () => viewer.current?.searchNext();
  const bar = (
    <div
      role="search"
      className="cluster rounded-lg border border-border bg-card pl-2 text-secondary"
    >
      <Search size={15} />
      <input
        type="search"
        className="h-8 w-28 px-1 text-foreground"
        placeholder="搜索全文"
        aria-label="搜索全文"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            if (e.shiftKey) prev();
            else next();
          }
        }}
      />
      <output className="text-xs">
        {result.status === "searching" ? "搜索中" : query && index + 1 + " / " + result.count}
      </output>
      <ToolbarButton icon={ChevronLeft} label="上一处" disabled={!result.count} onClick={prev} />
      <ToolbarButton icon={ChevronRight} label="下一处" disabled={!result.count} onClick={next} />
    </div>
  );
  return { bar, props: { searchQuery: query, onSearchStateChange } };
}
