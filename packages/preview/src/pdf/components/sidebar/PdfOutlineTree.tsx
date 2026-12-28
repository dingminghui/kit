import type { PDFDocumentProxy } from "pdfjs-dist";
import { usePdfOutline } from "../../hooks/usePdfOutline.js";
import { PdfOutlineNode } from "./PdfOutlineNode.js";

export interface PdfOutlineTreeProps {
  pdf: PDFDocumentProxy;
  page: number;
  onNavigate: (page: number) => void;
}

export function PdfOutlineTree({ pdf, page, onNavigate }: PdfOutlineTreeProps) {
  const items = usePdfOutline(pdf);

  if (!items) {
    return (
      <p role="status" className="p-6 text-center text-sm text-muted-foreground">
        正在加载目录...
      </p>
    );
  }

  if (items.length === 0) {
    return (
      <p role="status" className="p-6 text-center text-sm text-muted-foreground">
        该文档暂无目录大纲
      </p>
    );
  }

  return (
    <ul className="min-h-0 flex-1 overflow-auto overscroll-contain p-2 text-sm">
      {items.map((item, index) => (
        <PdfOutlineNode key={index} item={item} page={page} onNavigate={onNavigate} />
      ))}
    </ul>
  );
}
