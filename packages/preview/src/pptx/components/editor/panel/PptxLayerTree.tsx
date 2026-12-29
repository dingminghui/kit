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
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Film,
  Folder,
  GripVertical,
  Image,
  Shapes,
  Sigma,
  Table,
  Trash2,
  Type,
  Volume2,
} from "lucide-react";
import { useState } from "react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import { cn } from "../../../../utils/cn.js";
import type { EditableElement } from "../../../types.js";
import { canEnter } from "../../../utils/group.js";
import { extractPlainText } from "../../../utils/sanitize.js";
import type { Workspace } from "../PptxEditorProvider.js";

function elementIcon(type: EditableElement["type"]): LucideIcon {
  switch (type) {
    case "text":
      return Type;
    case "shape":
      return Shapes;
    case "image":
      return Image;
    case "table":
      return Table;
    case "chart":
      return BarChart3;
    case "group":
    case "diagram":
      return Folder;
    case "math":
      return Sigma;
    case "audio":
      return Volume2;
    case "video":
      return Film;
    default:
      return Shapes;
  }
}

function elementLabel(item: EditableElement): string {
  if (item.type === "text" || item.type === "shape") {
    const text = extractPlainText(item.content).replace(/\s+/g, " ").trim();
    if (text) return text.slice(0, 22);
    return item.name || (item.type === "text" ? "文本框" : "形状");
  }
  switch (item.type) {
    case "image":
      return "图片";
    case "table":
      return `表格 (${item.data.length}×${item.colWidths.length})`;
    case "chart":
      return "图表";
    case "group":
      return `组合 (${item.elements.length})`;
    case "diagram":
      return `图示 (${item.elements.length})`;
    case "math":
      return "公式";
    case "audio":
      return "音频";
    case "video":
      return "视频";
    default:
      return "元素";
  }
}

interface LayerRowProps {
  item: EditableElement;
  path: string[];
  depth: number;
  workspace: Workspace;
  expanded: Set<string>;
  onToggle: (uid: string) => void;
}

function LayerRow({ item, path, depth, workspace, expanded, onToggle }: LayerRowProps) {
  const { canvas, editor, active } = workspace;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.uid,
  });
  const group = canEnter(item);
  const isOpen = group && expanded.has(item.uid);
  const selected =
    canvas.selectedIds.includes(item.uid) && canvas.activeGroupPath.join("/") === path.join("/");
  const Icon = elementIcon(item.type);

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(isDragging && "relative z-20 opacity-80")}
    >
      <div
        className={cn(
          "group flex items-center gap-1 rounded-md py-1 pr-1 text-xs transition-colors hover:bg-muted",
          selected && "bg-accent font-medium text-accent-foreground",
        )}
        style={{ paddingLeft: 6 + depth * 14 }}
      >
        <button
          type="button"
          aria-label="拖动调整图层顺序"
          className="cursor-grab touch-none p-0.5 text-muted-foreground hover:text-foreground active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-3.5" />
        </button>
        {group ? (
          <button
            type="button"
            aria-label={isOpen ? "折叠组合" : "展开组合"}
            aria-expanded={isOpen}
            onClick={() => onToggle(item.uid)}
            className="cursor-pointer p-0.5 text-muted-foreground hover:text-foreground"
          >
            {isOpen ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
          </button>
        ) : (
          <span className="w-4 shrink-0" />
        )}
        <button
          type="button"
          onClick={() => {
            canvas.session.finishText();
            canvas.selectInScope(path, [item.uid]);
          }}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left"
        >
          <Icon className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">{elementLabel(item)}</span>
        </button>
        <ToolbarButton
          label="删除图层"
          className="size-6 min-w-6 p-0 text-destructive opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
          onClick={() => {
            canvas.session.finishText();
            editor.commitCommand({
              type: "DELETE_ELEMENTS",
              slideId: active.slideId,
              ids: [item.uid],
            });
            if (selected) canvas.select([]);
          }}
        >
          <Trash2 />
        </ToolbarButton>
      </div>
      {isOpen && (
        <LayerList
          items={item.elements}
          path={[...path, item.uid]}
          depth={depth + 1}
          workspace={workspace}
          expanded={expanded}
          onToggle={onToggle}
        />
      )}
    </div>
  );
}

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
        {visual.map((item) => (
          <LayerRow
            key={item.uid}
            item={item}
            path={path}
            depth={depth}
            workspace={workspace}
            expanded={expanded}
            onToggle={onToggle}
          />
        ))}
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
