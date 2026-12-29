import { Layers, SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import { cn } from "../../../../utils/cn.js";
import { usePptxWorkspace } from "../PptxEditorProvider.js";
import { ElementProperties } from "./ElementProperties.js";
import { PptxLayerTree } from "./layers/PptxLayerTree.js";

export function PptxPropertyPanel() {
  const workspace = usePptxWorkspace();
  const [tab, setTab] = useState<"props" | "layers">("props");
  if (!workspace?.panelOpen) return null;
  const { canvas, setPanelOpen } = workspace;
  return (
    <aside
      data-pptx-properties=""
      aria-label="属性面板"
      className="absolute inset-y-0 right-0 z-20 flex w-[min(19rem,90%)] shrink-0 flex-col border-l border-border bg-card text-sm text-card-foreground shadow-lg @5xl:static @5xl:shadow-none"
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") {
          if (canvas.editingElementId) canvas.exitText();
          else setPanelOpen(false);
        }
      }}
    >
      <div className="flex items-center justify-between border-b border-border py-1.5 pr-2 pl-2">
        <div role="tablist" aria-label="面板视图" className="flex items-center gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "props"}
            onClick={() => setTab("props")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              tab === "props"
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <SlidersHorizontal className="size-3.5" />
            属性
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "layers"}
            onClick={() => setTab("layers")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              tab === "layers"
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Layers className="size-3.5" />
            图层
          </button>
        </div>
        <ToolbarButton label="关闭属性面板" onClick={() => setPanelOpen(false)}>
          <X />
        </ToolbarButton>
      </div>
      <div
        key={tab === "props" ? canvas.selectedIds.join(",") : "layers"}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {tab === "props" ? (
          <ElementProperties workspace={workspace} />
        ) : (
          <PptxLayerTree workspace={workspace} />
        )}
      </div>
    </aside>
  );
}
