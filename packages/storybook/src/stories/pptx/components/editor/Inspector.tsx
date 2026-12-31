import { ChartEditor } from "./ChartEditor.js";
import { LayerTree } from "./LayerTree.js";
import { Opacity } from "./Opacity.js";
import { FillPanel } from "./style/FillPanel.js";
import { ImageMaskPanel } from "./style/ImageMaskPanel.js";
import { ShadowPanel } from "./style/ShadowPanel.js";
import { ShapeTextPanel } from "./style/ShapeTextPanel.js";
import { TextFormat } from "./TextFormat.js";
import type { EditorProps } from "./Toolbar.js";

const fields = [
  ["left", "X"],
  ["top", "Y"],
  ["width", "宽"],
  ["height", "高"],
  ["rotate", "旋转"],
] as const;
function Geometry({ editor }: EditorProps) {
  const [item] = editor.selectedElements;
  if (!item) return <p className="text-xs text-secondary">选择画布元素以调整属性</p>;
  if (editor.selectedElements.length > 1)
    return <p>已选中 {editor.selectedElements.length} 个元素</p>;
  return (
    <fieldset className="grid grid-cols-2 gap-2" disabled={item.locked}>
      <label className="cluster col-span-2 rounded-md bg-muted px-2 text-xs text-secondary">
        名称
        <input
          className="h-8 min-w-0 flex-1 text-foreground"
          type="text"
          aria-label="元素名称"
          value={item.name ?? ""}
          placeholder={item.type}
          onChange={(e) => editor.renameElement(item.uid, e.target.value)}
        />
      </label>
      {fields.map(([key, label]) => {
        const min = key === "width" || key === "height" ? 1 : undefined;
        return (
          <label key={key} className="cluster rounded-md bg-muted px-2 text-xs text-secondary">
            {label}
            <input
              className="h-8 min-w-0 flex-1 text-foreground"
              type="number"
              min={min}
              step="any"
              value={Number((item[key] ?? 0).toFixed(2))}
              onChange={(e) => {
                const value = e.target.valueAsNumber;
                if (Number.isFinite(value) && value >= (min ?? -Infinity))
                  editor.updateElementsGeometry([{ uid: item.uid, [key]: value }]);
              }}
            />
          </label>
        );
      })}
      {item.type === "image" && (
        <Opacity
          name="图片"
          opacity={item.opacity ?? 1}
          change={(opacity) => editor.updateElementProps(item.uid, { opacity })}
        />
      )}
    </fieldset>
  );
}
export function Inspector({ editor }: EditorProps) {
  const item = editor.selectedElements.length === 1 ? editor.selectedElements[0] : undefined;
  return (
    <aside
      data-pptx-keep-text-edit=""
      className="w-64 shrink-0 divide-y divide-border overflow-y-auto border-l border-border bg-card"
    >
      {item?.type === "chart" && <ChartEditor key={item.uid} chart={item} editor={editor} />}
      {item?.type === "math" && (
        <section className="p-4">
          <h2 className="caption">原生公式</h2>
          <p className="text-xs text-secondary">
            公式内容保持只读，支持调整位置与尺寸；
            {item.rawOoxml ? "导出时将无损保留原生 OMML 公式。" : "导出时将回退为图片。"}
          </p>
        </section>
      )}
      <fieldset disabled={item?.locked} className="min-w-0 p-4">
        <h2 className="caption">文字格式</h2>
        <TextFormat editor={editor} />
      </fieldset>
      {item?.type === "image" && <ImageMaskPanel item={item} editor={editor} />}
      {(item?.type === "text" || item?.type === "shape") && (
        <fieldset
          key={item.uid}
          disabled={item.locked}
          className="min-w-0 divide-y divide-border disabled:opacity-60"
        >
          <FillPanel item={item} editor={editor} />
          <ShadowPanel item={item} editor={editor} />
          <ShapeTextPanel item={item} editor={editor} />
        </fieldset>
      )}
      <section className="p-4">
        <h2 className="caption">位置与尺寸</h2>
        <Geometry editor={editor} />
      </section>
      <LayerTree editor={editor} />
    </aside>
  );
}
