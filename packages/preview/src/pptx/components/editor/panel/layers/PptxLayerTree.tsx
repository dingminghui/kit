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
import { useState } from "react";
import type { EditableElement } from "../../../../types.js";
import { canEnter } from "../../../../utils/group.js";
import type { Workspace } from "../../PptxEditorProvider.js";
import { LayerRow } from "./LayerRow.js";

interface LayerListProps {
  items: EditableElement[];
  path: string[];
  depth: number;
  workspace: Workspace;
  expanded: Set<string>;
  onToggle: (uid: string) => void;
}

function LayerList({ items, path, depth, workspace, expanded, onToggle }: LayerListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  // 图层面板从上到下对应画布从顶层到底层。
  const visual = [...items].reverse();
  const ids = visual.map((item) => item.uid);

  function handleDragEnd(event: DragEndEvent) {
    if (!event.over || event.active.id === event.over.id) return;
    const toVisual = ids.indexOf(String(event.over.id));
    if (toVisual < 0) return;
    const targetOrderIndex = items.length - 1 - toVisual;
    workspace.editor.commitCommand({
      type: "REORDER_ELEMENT",
      slideId: workspace.active.slideId,
      uid: String(event.active.id),
      index: targetOrderIndex,
    });
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {visual.map((item) => {
          const isOpen = canEnter(item) && expanded.has(item.uid);
          return (
            <LayerRow
              key={item.uid}
              item={item}
              path={path}
              depth={depth}
              workspace={workspace}
              isOpen={isOpen}
              onToggle={onToggle}
            >
              {isOpen && canEnter(item) && (
                <LayerList
                  items={item.elements}
                  path={[...path, item.uid]}
                  depth={depth + 1}
                  workspace={workspace}
                  expanded={expanded}
                  onToggle={onToggle}
                />
              )}
            </LayerRow>
          );
        })}
      </SortableContext>
    </DndContext>
  );
}

export function PptxLayerTree({ workspace }: { workspace: Workspace }) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const { elements } = workspace.active;

  function toggle(uid: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  }

  if (!elements.length) {
    return (
      <p className="p-4 text-center text-xs text-muted-foreground">当前幻灯片暂无可编辑图层</p>
    );
  }

  return (
    <div role="tree" aria-label="幻灯片图层" className="space-y-0.5 p-2">
      <LayerList
        items={elements}
        path={[]}
        depth={0}
        workspace={workspace}
        expanded={expanded}
        onToggle={toggle}
      />
    </div>
  );
}
