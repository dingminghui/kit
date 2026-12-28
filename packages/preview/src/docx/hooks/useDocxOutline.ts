import { useMemo } from "react";
import type { DocxLayout, DocxOutlineItem } from "../types.js";
import { headingLevel } from "../utils/render.js";

function getLevel(element: HTMLElement, headings: Map<string, number>) {
  if (element.tagName !== "P") return Number(element.tagName.slice(1));
  for (const name of element.classList) {
    const level = headings.get(name) ?? headingLevel(name.replace(/^docx_/, ""));
    if (level) return level;
  }
}

export function useDocxOutline(layout?: DocxLayout) {
  const pages = layout?.pages;
  const headings = layout?.headings;
  return useMemo(() => {
    const items: DocxOutlineItem[] = [];
    if (!pages || !headings) return items;
    const stack: DocxOutlineItem[] = [];
    pages.forEach((page, index) => {
      for (const element of page.querySelectorAll<HTMLElement>("h1,h2,h3,h4,h5,h6,p[class]")) {
        const level = getLevel(element, headings);
        if (!level || element.closest("header,footer")) continue;
        const title = element.textContent.trim();
        if (!title) continue;
        while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
        const item: DocxOutlineItem = { title, level, element, pageNumber: index + 1, items: [] };
        const siblings = stack.at(-1)?.items ?? items;
        siblings.push(item);
        stack.push(item);
      }
    });
    return items;
  }, [pages, headings]);
}
