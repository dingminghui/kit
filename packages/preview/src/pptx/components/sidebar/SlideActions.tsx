import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Copy, Loader2, Sparkles, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";
import { cn } from "../../../utils/cn.js";
import type { usePptxPages } from "../../hooks/usePptxPages.js";
import { usePptxWorkspace } from "../editor/PptxEditorProvider.js";

export interface SlideActionsProps {
  slideId: string;
  index: number;
  active: boolean;
  count: number;
  pages: ReturnType<typeof usePptxPages>;
  children: ReactNode;
}

export function SlideActions({
  slideId,
  index,
  active,
  count,
  pages,
  children,
}: SlideActionsProps) {
  const workspace = usePptxWorkspace();
  const isRegenerating = workspace?.regeneratingId === slideId;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: slideId,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        "group relative cursor-grab touch-none active:cursor-grabbing",
        isDragging && "z-20 opacity-80 shadow-md",
      )}
      {...attributes}
      {...listeners}
    >
      {children}
      <div
        onPointerDown={(event) => event.stopPropagation()}
        className={cn(
          "absolute right-1 bottom-1 flex rounded-md border border-border bg-popover text-popover-foreground shadow-sm",
          !active &&
            !isRegenerating &&
            "pointer-events-none opacity-0 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100",
        )}
      >
        {workspace?.canRegenerate && (
          <ToolbarButton
            className="size-6 min-w-6 p-0"
            disabled={Boolean(workspace.regeneratingId)}
            label={`AI 重生成第 ${index + 1} 页`}
            onClick={() => void workspace.regenerateSlide(index)}
          >
            {isRegenerating ? <Loader2 className="animate-spin" /> : <Sparkles />}
          </ToolbarButton>
        )}
        <ToolbarButton
          className="size-6 min-w-6 p-0"
          label={`复制第 ${index + 1} 页`}
          onClick={() => pages.duplicate(index)}
        >
          <Copy />
        </ToolbarButton>
        <ToolbarButton
          className="size-6 min-w-6 p-0 text-destructive"
          disabled={count <= 1}
          label={`删除第 ${index + 1} 页`}
          onClick={() => pages.remove(index)}
        >
          <Trash2 />
        </ToolbarButton>
      </div>
    </div>
  );
}
