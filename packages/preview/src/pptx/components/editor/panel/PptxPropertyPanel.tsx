import { Layers, LogIn, SlidersHorizontal, Ungroup, X } from "lucide-react";
import { useState } from "react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import { cn } from "../../../../utils/cn.js";
import { canEnter } from "../../../utils/group.js";
import type { Workspace } from "../PptxEditorProvider.js";
import { usePptxWorkspace } from "../PptxEditorProvider.js";
import { AppearanceSection } from "./AppearanceSection.js";
import { ColorField, Section } from "./Fields.js";
import { GeometrySection } from "./GeometrySection.js";
import { ImageSection } from "./ImageSection.js";
import { PptxLayerTree } from "./PptxLayerTree.js";
import { TextStyleSection } from "./TextStyleSection.js";

function slideBackgroundColor(fill: Workspace["active"]["fill"]) {
  if (fill?.type === "color" && fill.value && fill.value !== "transparent") return fill.value;
  return "#ffffff";
}

function SlideBackgroundSection({ workspace }: { workspace: Workspace }) {
  const { editor, active } = workspace;
  const { size, themeColors } = editor.presentation;
  return (
    <Section title="幻灯片">
      <p className="text-xs text-muted-foreground">
        画布尺寸 {Math.round(size.width)} × {Math.round(size.height)} px
      </p>
      <ColorField
        label="背景色"
        colors={themeColors}
        value={slideBackgroundColor(active.fill)}
        onChange={(value) =>
          editor.commitCommand({
            type: "UPDATE_SLIDE_FILL",
            slideId: active.slideId,
            fill: { type: "color", value },
          })
        }
      />
    </Section>
  );
}

function Properties({ workspace }: { workspace: Workspace }) {
  const { selected } = workspace.canvas;
  if (!selected.length) return <SlideBackgroundSection workspace={workspace} />;
  const [item] = workspace.canvas.localSelected;
  const geometry = <GeometrySection workspace={workspace} />;
  if (selected.length !== 1) return geometry;
  if (canEnter(item))
    return (
      <>
        {geometry}
        <Section title="组合">
          <div className="flex gap-2">
            <ToolbarButton
              label="进入组合"
              className="gap-1"
              onClick={() => workspace.canvas.enterGroup(item)}
            >
              <LogIn />
              进入组合
            </ToolbarButton>
            <ToolbarButton
              label="取消组合"
              className="gap-1"
              onClick={() => workspace.canvas.ungroup(item)}
            >
              <Ungroup />
              取消组合
            </ToolbarButton>
          </div>
        </Section>
      </>
    );
  if (item.type === "text" || item.type === "shape")
    return (
      <>
        {geometry}
        <TextStyleSection workspace={workspace} item={item} />
        <AppearanceSection item={item} update={(props) => workspace.update(item.uid, props)} />
      </>
    );
  if (item.type === "image")
    return (
      <>
        {geometry}
        <ImageSection item={item} workspace={workspace} />
      </>
    );
  return (
    <>
      {geometry}
      <p className="p-4 text-xs leading-relaxed text-muted-foreground">
        可调整位置、尺寸和层级，暂不支持编辑此元素的内部数据。
      </p>
    </>
  );
}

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
          <Properties workspace={workspace} />
        ) : (
          <PptxLayerTree workspace={workspace} />
        )}
      </div>
    </aside>
  );
}
