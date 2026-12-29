import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronRight, GripVertical, Lock, Trash2, Unlock } from "lucide-react";
import type { ReactNode } from "react";
import { ToolbarButton } from "../../../../../components/ui/ToolbarButton.js";
import { cn } from "../../../../../utils/cn.js";
import type { EditableElement } from "../../../../types.js";
import { canEnter } from "../../../../utils/group.js";
import type { Workspace } from "../../PptxEditorProvider.js";
import { elementIcon, elementLabel } from "./layerMeta.js";

export interface LayerRowProps {
  item: EditableElement;
  path: string[];
  depth: number;
  workspace: Workspace;
  isOpen: boolean;
  onToggle: (uid: string) => void;
  children?: ReactNode;
}

export function LayerRow({
  item,
  path,
  depth,
  workspace,
  isOpen,
  onToggle,
  children,
}: LayerRowProps) {
  const { canvas, editor, active } = workspace;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.uid,
  });
  const group = canEnter(item);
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
          disabled={item.locked}
          onClick={() => {
            canvas.session.finishText();
            canvas.selectInScope(path, [item.uid]);
          }}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-1.5 text-left",
            item.locked ? "cursor-not-allowed text-muted-foreground opacity-70" : "cursor-pointer",
          )}
        >
          <Icon className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">{elementLabel(item)}</span>
        </button>
        <ToolbarButton
          label={item.locked ? "解锁图层" : "锁定图层"}
          className={cn(
            "size-6 min-w-6 p-0",
            item.locked
              ? "text-foreground opacity-100"
              : "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100",
          )}
          onClick={() => {
            canvas.session.finishText();
            const nextLocked = !item.locked;
            editor.commitCommand({
              type: "SET_ELEMENT_LOCKED",
              slideId: active.slideId,
              uid: item.uid,
              locked: nextLocked,
            });
            if (nextLocked && selected) canvas.select([]);
          }}
        >
          {item.locked ? <Lock /> : <Unlock />}
        </ToolbarButton>
        <ToolbarButton
          label="删除图层"
          disabled={item.locked}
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
      {children}
    </div>
  );
}
