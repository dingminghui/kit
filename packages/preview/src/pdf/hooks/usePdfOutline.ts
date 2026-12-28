import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useState } from "react";

type Entry = Awaited<ReturnType<PDFDocumentProxy["getOutline"]>>[number];

export interface OutlineItem {
  title: string;
  pageNumber?: number;
  items: OutlineItem[];
}

/** 兼容命名目标、直接页索引和间接页引用，损坏的目标仍保留其子目录。 */
async function resolvePage(pdf: PDFDocumentProxy, dest: Entry["dest"]) {
  try {
    const target = typeof dest === "string" ? await pdf.getDestination(dest) : dest;
    const ref = target?.[0];
    if (ref == null) return;
    const index = typeof ref === "number" ? ref : await pdf.getPageIndex(ref);
    if (Number.isInteger(index) && index >= 0 && index < pdf.numPages) return index + 1;
  } catch {
    return undefined;
  }
}

/** 只在查看大纲时解析目录。 */
export function usePdfOutline(pdf: PDFDocumentProxy) {
  const [outline, setOutline] = useState<OutlineItem[]>();
  useEffect(() => {
    let cancelled = false;
    async function resolve(entries: Entry[]): Promise<OutlineItem[]> {
      const items: OutlineItem[] = [];
      for (const entry of entries) {
        if (cancelled) break;
        const pageNumber = await resolvePage(pdf, entry.dest);
        items.push({
          title: entry.title || "未命名章节",
          pageNumber,
          items: await resolve(entry.items ?? []),
        });
      }
      return items;
    }
    pdf
      .getOutline()
      .then((entries) => resolve(entries ?? []))
      .then(
        (items) => {
          if (!cancelled) setOutline(items);
        },
        () => {
          if (!cancelled) setOutline([]);
        },
      );
    return () => {
      cancelled = true;
    };
  }, [pdf]);
  return outline;
}
