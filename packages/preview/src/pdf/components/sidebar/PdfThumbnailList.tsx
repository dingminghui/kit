import { useLayoutEffect, useRef, useState } from "react";
import type { PdfPageSize, PdfRotation } from "../../types.js";
import { PdfThumbnailItem } from "./PdfThumbnailItem.js";

export interface PdfThumbnailListProps {
  page: number;
  numPages: number;
  rotation: PdfRotation;
  estimate: PdfPageSize;
  onNavigate: (page: number) => void;
}

/** 共用一个观察器，预加载滚动区上下约一张缩略图。 */
export function PdfThumbnailList({
  page,
  numPages,
  rotation,
  estimate,
  onNavigate,
}: PdfThumbnailListProps) {
  const list = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(new Set<number>());

  useLayoutEffect(() => {
    const root = list.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        setVisible((prev) => {
          const next = new Set(prev);
          for (const entry of entries) {
            const number = Number(entry.target.getAttribute("data-thumbnail"));
            if (entry.isIntersecting) next.add(number);
            else next.delete(number);
          }
          return next;
        });
      },
      { root, rootMargin: "240px 0px" },
    );
    for (const item of root.children) observer.observe(item);
    return () => observer.disconnect();
  }, [numPages]);

  useLayoutEffect(() => {
    const root = list.current;
    const item = root?.children[page - 1] as HTMLElement | undefined;
    if (!root || !item) return;
    const top = item.offsetTop;
    const outOfView =
      top < root.scrollTop || top + item.offsetHeight > root.scrollTop + root.clientHeight;
    if (outOfView) {
      root.scrollTop = top + (item.offsetHeight - root.clientHeight) / 2;
    }
  }, [page, rotation, estimate]);

  return (
    <div ref={list} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
      {Array.from({ length: numPages }, (_, index) => {
        const number = index + 1;
        return (
          <PdfThumbnailItem
            key={number}
            number={number}
            active={page === number}
            visible={visible.has(number)}
            rotation={rotation}
            estimate={estimate}
            onNavigate={onNavigate}
          />
        );
      })}
    </div>
  );
}
