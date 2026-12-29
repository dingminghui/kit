import { useLayoutEffect, useState } from "react";
import type { DocxViewerProps } from "../types.js";
import { useSearchState } from "./useSearchState.js";

type Match = HTMLElement[];

function highlight(root: ShadowRoot, keyword: string) {
  const matches: Match[] = [];
  const restore: (() => void)[] = [];
  const pattern = new RegExp(keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");

  // Word 常把同一个词拆成多个格式片段。按段落匹配，再把命中区间映射回原文本节点。
  for (const block of root.querySelectorAll("section.docx :is(p,h1,h2,h3,h4,h5,h6)")) {
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    let text = "";
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (!node.length || node.parentElement?.closest("p,h1,h2,h3,h4,h5,h6") !== block) continue;
      nodes.push(node);
      text += node.data;
    }
    const ranges = Array.from(text.matchAll(pattern), (hit) => {
      const marks: Match = [];
      matches.push(marks);
      return { start: hit.index, end: hit.index + hit[0].length, marks };
    });

    let offset = 0;
    let index = 0;
    for (const node of nodes) {
      if (index >= ranges.length) break;
      const limit = offset + node.length;
      const parts: (Text | HTMLElement)[] = [];
      let cursor = 0;
      while (index < ranges.length && ranges[index].start < limit) {
        const range = ranges[index];
        const start = Math.max(0, range.start - offset);
        const end = Math.min(node.length, range.end - offset);
        if (cursor < start) parts.push(document.createTextNode(node.data.slice(cursor, start)));
        const mark = document.createElement("mark");
        mark.dataset.docxSearch = "";
        mark.setAttribute("part", "match");
        mark.textContent = node.data.slice(start, end);
        parts.push(mark);
        range.marks.push(mark);
        cursor = end;
        if (range.end > limit) break;
        index++;
      }
      if (parts.length) {
        if (cursor < node.length) parts.push(document.createTextNode(node.data.slice(cursor)));
        node.replaceWith(...parts);
        restore.push(() => {
          parts[0].replaceWith(node);
          for (const part of parts.slice(1)) part.remove();
        });
      }
      offset = limit;
    }
  }
  return { matches, clear: () => restore.forEach((undo) => undo()) };
}

export function useDocxSearch(
  {
    searchQuery: query = "",
    activeMatchIndex: controlledIndex,
    onSearchStateChange,
  }: DocxViewerProps,
  root: ShadowRoot | undefined,
  reveal: (element: HTMLElement, center: boolean) => void,
) {
  const [result, setResult] = useState<{ root: ShadowRoot; keyword: string; matches: Match[] }>();
  const [localIndex, setIndex] = useState(0);
  const keyword = query.trim();
  const matches =
    result && result.root === root && result.keyword === keyword ? result.matches : undefined;
  const count = matches?.length ?? 0;
  const activeMatchIndex =
    count > 0
      ? Math.max(0, Math.min(count - 1, Math.trunc(controlledIndex ?? localIndex) || 0))
      : 0;
  const active = matches?.[activeMatchIndex];

  useLayoutEffect(() => {
    if (!root || !keyword) return;
    let result: ReturnType<typeof highlight> | undefined;
    const timer = window.setTimeout(() => {
      result = highlight(root, keyword);
      setIndex(0);
      setResult({ root, keyword, matches: result.matches });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      result?.clear();
      setResult(undefined);
    };
  }, [root, keyword]);

  useLayoutEffect(() => {
    if (!active) return;
    for (const mark of active) {
      mark.dataset.active = "true";
      mark.setAttribute("part", "active-match");
    }
    reveal(active[0], true);
    return () => {
      for (const mark of active) {
        delete mark.dataset.active;
        mark.setAttribute("part", "match");
      }
    };
  }, [active, reveal]);

  function goToMatch(index: number) {
    if (!count) return;
    const next = ((Math.trunc(index) % count) + count) % count;
    if (next === activeMatchIndex && active) {
      reveal(active[0], true);
      return;
    }
    if (controlledIndex === undefined) setIndex(next);
    else onSearchStateChange?.({ query, count, activeIndex: next, status: "ready" });
  }
  function move(step: number) {
    goToMatch(activeMatchIndex + step);
  }

  let status: "idle" | "searching" | "ready" = "idle";
  if (keyword && root) status = matches ? "ready" : "searching";
  const clearSearch = useSearchState(query, count, activeMatchIndex, status, onSearchStateChange);
  return { clearSearch, goToMatch, searchNext: () => move(1), searchPrev: () => move(-1) };
}
