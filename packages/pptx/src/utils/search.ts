import type { PptxSearchMatch } from "../types.js";
import { readTextBlock } from "./sanitize.js";

export function findMatches(slideTexts: string[], keyword: string): PptxSearchMatch[] {
  if (!keyword) return [];
  const pattern = new RegExp(keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
  return slideTexts.flatMap((text, index) =>
    Array.from(text.matchAll(pattern), (hit) => ({
      slideNumber: index + 1,
      index: hit.index,
      length: hit[0].length,
    })),
  );
}

interface Range {
  start: number;
  end: number;
  marks: HTMLElement[];
}

function markText(node: Text, offset: number, ranges: Range[], first: number) {
  const parts: (Text | HTMLElement)[] = [];
  let cursor = 0;
  for (let i = first; i < ranges.length && ranges[i].start < offset + node.length; i++) {
    const { start, end, marks } = ranges[i];
    const from = Math.max(0, start - offset);
    const to = Math.min(node.length, end - offset);
    if (cursor < from) parts.push(document.createTextNode(node.data.slice(cursor, from)));
    const mark = document.createElement("mark");
    mark.dataset.pptxSearch = "";
    mark.textContent = node.data.slice(from, to);
    parts.push(mark);
    marks.push(mark);
    cursor = to;
  }
  if (cursor < node.length) parts.push(document.createTextNode(node.data.slice(cursor)));
  node.replaceWith(...parts);
  // 原样放回 React 持有的文本节点，不合并相邻节点或重写父元素。
  return () => {
    parts[0].replaceWith(node);
    for (let i = 1; i < parts.length; i++) parts[i].remove();
  };
}

export function highlightMatches(
  root: HTMLElement,
  slideTexts: string[],
  matches: PptxSearchMatch[],
) {
  const pages = new Map<number, Range[]>();
  const marks = matches.map(({ slideNumber, index, length }) => {
    const ranges = pages.get(slideNumber) ?? [];
    const fragments: HTMLElement[] = [];
    ranges.push({ start: index, end: index + length, marks: fragments });
    pages.set(slideNumber, ranges);
    return fragments;
  });
  const restore: (() => void)[] = [];
  for (const slide of root.querySelectorAll<HTMLElement>("[data-pptx-slide]")) {
    const number = Number(slide.dataset.pptxSlide);
    const ranges = pages.get(number);
    if (!ranges) continue;
    const text = slideTexts[number - 1];
    let cursor = 0;
    let first = 0;
    for (const block of slide.querySelectorAll<HTMLElement>("[data-pptx-text]")) {
      const source = block.dataset.pptxText;
      const content = source ? undefined : readTextBlock(block);
      const value = source || content?.text;
      if (!value) continue;
      const start = text.indexOf(value, cursor);
      if (start === -1) continue;
      cursor = start + value.length;
      // 公式的排版节点顺序与原文不同，按原文定位并高亮整个公式。
      if (!content) {
        while (first < ranges.length && ranges[first].end <= start) first++;
        if (first < ranges.length && ranges[first].start < cursor) {
          for (let i = first; i < ranges.length && ranges[i].start < cursor; i++) {
            ranges[i].marks.push(block);
          }
          block.dataset.pptxSearch = "";
          restore.push(() => delete block.dataset.pptxSearch);
        }
        continue;
      }
      for (const { node, offset } of content.nodes) {
        const position = start - content.leading + offset;
        while (first < ranges.length && ranges[first].end <= position) first++;
        if (first === ranges.length) break;
        if (node.length && ranges[first].start < position + node.length) {
          restore.push(markText(node, position, ranges, first));
        }
      }
    }
  }
  return { marks, clear: () => restore.forEach((undo) => undo()) };
}
