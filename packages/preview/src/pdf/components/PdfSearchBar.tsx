import { ChevronDown, ChevronUp, X } from "lucide-react";
import type { RefObject } from "react";
import { ToolbarButton } from "../../components/ui/ToolbarButton.js";
import type { usePdfSearch } from "../hooks/usePdfSearch.js";

interface SearchProps {
  input: RefObject<HTMLInputElement | null>;
  search: ReturnType<typeof usePdfSearch>;
  onClose: () => void;
}

/** 搜索栏独占一行，确保页首命中内容不被遮挡。 */
export function PdfSearchBar({ input, search, onClose }: SearchProps) {
  return (
    <div
      role="search"
      aria-label="页内搜索"
      className="relative z-20 flex shrink-0 items-center justify-end gap-1 border-b border-border bg-card px-2 py-1.5 text-sm"
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Escape") onClose();
        if (event.key === "Enter" && event.target === input.current) {
          event.preventDefault();
          if (event.shiftKey) search.goToPrevMatch();
          else search.goToNextMatch();
        }
      }}
    >
      <input
        ref={input}
        autoFocus
        aria-label="搜索关键词"
        placeholder="输入关键词搜索..."
        value={search.query}
        onChange={(event) => search.changeQuery(event.target.value)}
        className="h-8 w-56 min-w-0 rounded-md border border-border bg-background px-2 outline-none focus:ring-2 focus:ring-ring"
      />
      <span
        role="status"
        className="min-w-16 shrink-0 text-center text-xs text-muted-foreground tabular-nums"
      >
        {search.status}
      </span>
      <ToolbarButton label="上一个" disabled={!search.count} onClick={search.goToPrevMatch}>
        <ChevronUp />
      </ToolbarButton>
      <ToolbarButton label="下一个" disabled={!search.count} onClick={search.goToNextMatch}>
        <ChevronDown />
      </ToolbarButton>
      <ToolbarButton label="关闭" onClick={onClose}>
        <X />
      </ToolbarButton>
    </div>
  );
}
