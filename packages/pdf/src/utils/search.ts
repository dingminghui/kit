import type { PageProps, TextContent } from "react-pdf";

export interface PdfMatch {
  pageNumber: number;
  matchIndexInPage: number;
}

/** 页内一次命中可能被字体、字距或换行拆分到多个文本片段 */
interface Segment {
  start: number;
  end: number;
  matchIndex: number;
}

export type PageHighlights = Map<number, Segment[]>;

interface CharOrigin {
  itemIndex: number;
  start: number;
  end: number;
}

export interface IndexedPage {
  text: string;
  origins: (CharOrigin | null)[];
}

const ASCII_WORD = /^[a-z0-9]$/i;

/**
 * 将字符流归一化为可检索文本：
 * - 使用 NFKC + 小写处理全角/半角、康熙部首、连字（如 ﬁ）等 PDF 常见字符差异；
 * - 仅在相邻两个 ASCII 字母/数字之间保留单个空格，其余空白与换行直接折叠，
 *   解决中文 PDF 因字距空格或自动换行导致关键词无法匹配的问题。
 */
function appendNormalized(
  target: { text: string; origins: (CharOrigin | null)[]; pendingSpace: boolean },
  raw: string,
  origin?: CharOrigin,
) {
  let offset = 0;
  for (const ch of raw) {
    const end = offset + ch.length;
    if (/\s/.test(ch)) {
      if (target.text.length > 0) target.pendingSpace = true;
      offset = end;
      continue;
    }

    const normalized = ch.normalize("NFKC").toLowerCase();
    for (const unit of normalized) {
      if (/\s/.test(unit)) {
        if (target.text.length > 0) target.pendingSpace = true;
        continue;
      }

      if (target.pendingSpace) {
        const prev = target.text[target.text.length - 1] ?? "";
        if (ASCII_WORD.test(prev) && ASCII_WORD.test(unit)) {
          target.text += " ";
          target.origins.push(null);
        }
        target.pendingSpace = false;
      }

      target.text += unit;
      // indexOf 返回 UTF-16 偏移量，补充平面字符需要占两个位置。
      for (let i = 0; i < unit.length; i++)
        target.origins.push(origin ? { itemIndex: origin.itemIndex, start: offset, end } : null);
    }
    offset = end;
  }
}

export function normalizeQuery(query: string): string {
  const state = { text: "", origins: [] as (CharOrigin | null)[], pendingSpace: false };
  appendNormalized(state, query);
  return state.text;
}

/** 保留每个归一化字符对应的原始 itemIndex 与字符区间，供文本层精确还原高亮 */
export function indexPage({ items }: TextContent): IndexedPage {
  const state = { text: "", origins: [] as (CharOrigin | null)[], pendingSpace: false };
  items.forEach((item, itemIndex) => {
    if (!("str" in item)) return;
    if (item.str) {
      appendNormalized(state, item.str, { itemIndex, start: 0, end: item.str.length });
    }
    if (item.hasEOL && state.text.length > 0) {
      state.pendingSpace = true;
    }
  });
  return { text: state.text, origins: state.origins };
}

export function searchPages(pages: IndexedPage[], query: string) {
  const matches: PdfMatch[] = [];
  const highlights = new Map<number, PageHighlights>();
  const hasText = pages.some((page) => page.text.length > 0);
  const needle = normalizeQuery(query);
  if (!needle) return { matches, highlights, hasText };

  pages.forEach(({ text, origins }, pageIdx) => {
    if (!text) return;
    const pageNumber = pageIdx + 1;
    const items: PageHighlights = new Map();
    let matchIndex = 0;
    let from = 0;

    while (from <= text.length - needle.length) {
      const start = text.indexOf(needle, from);
      if (start === -1) break;
      const end = start + needle.length;

      for (let i = start; i < end; i++) {
        const origin = origins[i];
        if (!origin) continue;
        const ranges = items.get(origin.itemIndex) ?? [];
        const prev = ranges[ranges.length - 1];
        if (prev && prev.matchIndex === matchIndex && prev.end >= origin.start) {
          prev.end = Math.max(prev.end, origin.end);
        } else {
          ranges.push({ start: origin.start, end: origin.end, matchIndex });
        }
        items.set(origin.itemIndex, ranges);
      }

      matches.push({ pageNumber, matchIndexInPage: matchIndex++ });
      from = end;
    }

    if (items.size) highlights.set(pageNumber, items);
  });

  return { matches, highlights, hasText };
}

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** 仅拼接固定标签，命中与非命中部分均按纯文本转义 */
export function createTextRenderer(
  items: PageHighlights,
  active?: number,
): NonNullable<PageProps["customTextRenderer"]> {
  return ({ itemIndex, str }) => {
    const ranges = items.get(itemIndex);
    if (!ranges?.length) return escapeHtml(str);

    let offset = 0;
    let html = "";
    for (const { start, end, matchIndex } of ranges) {
      const safeStart = Math.max(offset, start);
      const safeEnd = Math.min(str.length, end);
      if (safeEnd <= safeStart) continue;
      html += escapeHtml(str.slice(offset, safeStart));
      html +=
        matchIndex === active
          ? '<mark style="color:inherit" data-pdf-match="" data-pdf-active-match="true">'
          : '<mark style="color:inherit" data-pdf-match="">';
      html += escapeHtml(str.slice(safeStart, safeEnd)) + "</mark>";
      offset = safeEnd;
    }
    return html + escapeHtml(str.slice(offset));
  };
}
