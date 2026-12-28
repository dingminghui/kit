import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { cn } from "../../../utils/cn.js";
import type { OutlineItem } from "../../hooks/usePdfOutline.js";

export interface PdfOutlineNodeProps {
  item: OutlineItem;
  page: number;
  onNavigate: (page: number) => void;
}

/** 目录节点的展开状态独立于页码，翻页时保留手动折叠结果。 */
export function PdfOutlineNode({ item, page, onNavigate }: PdfOutlineNodeProps) {
  const [open, setOpen] = useState(true);
  const { pageNumber, title, items } = item;
  const isCurrent = pageNumber === page;

  return (
    <li>
      <div
        className={cn(
          "flex items-center rounded-md",
          isCurrent && "bg-accent font-medium text-accent-foreground",
        )}
      >
        {items.length > 0 ? (
          <button
            type="button"
            className="cursor-pointer rounded p-1 hover:bg-muted"
            aria-label={`${open ? "收起" : "展开"}${title}`}
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
          >
            <ChevronRight className={cn("size-4", open && "rotate-90")} />
          </button>
        ) : (
          <span className="w-6 shrink-0" />
        )}
        <button
          type="button"
          className="min-w-0 flex-1 cursor-pointer rounded-md px-1 py-2 text-left break-all hover:bg-muted disabled:cursor-default"
          aria-current={isCurrent ? "page" : undefined}
          disabled={!pageNumber}
          onClick={() => pageNumber && onNavigate(pageNumber)}
        >
          {title}
        </button>
      </div>
      {open && items.length > 0 && (
        <ul className="pl-3">
          {items.map((child, index) => (
            <PdfOutlineNode key={index} item={child} page={page} onNavigate={onNavigate} />
          ))}
        </ul>
      )}
    </li>
  );
}
