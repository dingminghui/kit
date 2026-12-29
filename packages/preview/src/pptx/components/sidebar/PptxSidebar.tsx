import type { DragEndEvent } from "@dnd-kit/core";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { FilePlus2 } from "lucide-react";
import type { RefObject } from "react";
import { useLayoutEffect, useRef } from "react";
import { SidebarDrawer } from "../../../components/ui/SidebarDrawer.js";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";
import type { PptxPresentation } from "../../types.js";
import { usePptxWorkspace } from "../editor/PptxEditorProvider.js";
import { PptxThumbnailItem } from "./PptxThumbnailItem.js";

interface SidebarProps {
  container: RefObject<HTMLDivElement | null>;
  presentation: PptxPresentation;
  slide: number;
  onNavigate: (slide: number) => void;
  onClose: () => void;
}

export function PptxSidebar({ container, presentation, slide, onNavigate, onClose }: SidebarProps) {
  const workspace = usePptxWorkspace();
  const list = useRef<HTMLDivElement>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useLayoutEffect(() => {
    const root = list.current;
    const item = root?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!root || !item) return;
    const top =
      item.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop;
    if (top < root.scrollTop || top + item.offsetHeight > root.scrollTop + root.clientHeight) {
      root.scrollTop = top + (item.offsetHeight - root.clientHeight) / 2;
    }
  }, [slide, workspace?.active.slideId]);

  const editableSlides = workspace?.editor.presentation.slides;
  const slideIds = editableSlides?.map((item) => item.slideId) ?? [];

  function handleDragEnd(event: DragEndEvent) {
    if (!workspace || !event.over || event.active.id === event.over.id) return;
    const from = slideIds.indexOf(String(event.active.id));
    const to = slideIds.indexOf(String(event.over.id));
    if (from >= 0 && to >= 0) workspace.pages.move(from, to);
  }

  const items = presentation.slides.map((_, index) => {
    const slideId = editableSlides?.[index]?.slideId;
    return (
      <PptxThumbnailItem
        key={slideId ?? index}
        actions={workspace && slideId ? { pages: workspace.pages, slideId } : undefined}
        presentation={presentation}
        number={index + 1}
        active={slide === index + 1}
        onNavigate={onNavigate}
      />
    );
  });

  return (
    <SidebarDrawer
      container={container}
      label="PPTX 侧边栏"
      onClose={onClose}
      header={
        <div className="flex items-center justify-between">
          <h2 className="px-2 py-1.5 text-sm font-medium">缩略图</h2>
          {workspace && (
            <ToolbarButton
              label="新增空白页"
              className="gap-1 text-xs"
              onClick={workspace.pages.add}
            >
              <FilePlus2 />
              新增空白页
            </ToolbarButton>
          )}
        </div>
      }
    >
      <div ref={list} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {workspace ? (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={slideIds} strategy={verticalListSortingStrategy}>
              {items}
            </SortableContext>
          </DndContext>
        ) : (
          items
        )}
      </div>
    </SidebarDrawer>
  );
}
