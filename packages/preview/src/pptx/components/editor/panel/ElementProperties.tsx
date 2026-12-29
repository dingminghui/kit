import { LogIn, Ungroup } from "lucide-react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import { canEnter } from "../../../utils/group.js";
import type { Workspace } from "../PptxEditorProvider.js";
import { AppearanceSection } from "./AppearanceSection.js";
import { ColorField, Section } from "./Fields.js";
import { GeometrySection } from "./GeometrySection.js";
import { ImageSection } from "./ImageSection.js";
import { TextStyleSection } from "./text/TextStyleSection.js";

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

export function ElementProperties({ workspace }: { workspace: Workspace }) {
  const { selected } = workspace.canvas;
  if (!selected.length) return <SlideBackgroundSection workspace={workspace} />;
  const [item] = workspace.canvas.localSelected;
  const geometry = <GeometrySection workspace={workspace} />;
  if (selected.length !== 1 || !item) return geometry;
  if (canEnter(item)) {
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
  }
  if (item.type === "text" || item.type === "shape") {
    return (
      <>
        {geometry}
        <TextStyleSection workspace={workspace} item={item} />
        <AppearanceSection item={item} update={(props) => workspace.update(item.uid, props)} />
      </>
    );
  }
  if (item.type === "image") {
    return (
      <>
        {geometry}
        <ImageSection item={item} workspace={workspace} />
      </>
    );
  }
  return (
    <>
      {geometry}
      <p className="p-4 text-xs leading-relaxed text-muted-foreground">
        可调整位置、尺寸和层级，暂不支持编辑此元素的内部数据。
      </p>
    </>
  );
}
