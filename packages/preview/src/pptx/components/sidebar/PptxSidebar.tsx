import type { RefObject } from "react";
import { useLayoutEffect, useRef } from "react";
import { SidebarDrawer } from "../../../components/ui/SidebarDrawer.js";
import type { PptxPresentation } from "../../types.js";
import { PptxThumbnailItem } from "./PptxThumbnailItem.js";

interface SidebarProps {
  container: RefObject<HTMLDivElement | null>;
  presentation: PptxPresentation;
  slide: number;
  onNavigate: (slide: number) => void;
  onClose: () => void;
}

export function PptxSidebar({ container, presentation, slide, onNavigate, onClose }: SidebarProps) {
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = list.current;
    const item = root?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!root || !item) return;
    const top = item.offsetTop;
    if (top < root.scrollTop || top + item.offsetHeight > root.scrollTop + root.clientHeight) {
      root.scrollTop = top + (item.offsetHeight - root.clientHeight) / 2;
    }
  }, [slide]);

  return (
    <SidebarDrawer
      container={container}
      label="PPTX 侧边栏"
      onClose={onClose}
      header={<h2 className="px-2 py-1.5 text-sm font-medium">缩略图</h2>}
    >
      <div ref={list} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {presentation.slides.map((_, index) => (
          <PptxThumbnailItem
            key={index}
            presentation={presentation}
            number={index + 1}
            active={slide === index + 1}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    </SidebarDrawer>
  );
}
