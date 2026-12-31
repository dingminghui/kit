import { buildRoundRectPath, getRoundRectRadiusRatio } from "@kit/pptx";
import type { TextPanelProps } from "./Fields.js";
import { NumberField, SelectField, ToggleField } from "./Fields.js";

const edges = { t: "上", r: "右", b: "下", l: "左" } as const;

export function ShapeTextPanel({ item, editor }: TextPanelProps) {
  const direction =
    item.textDirection ?? (item.type === "text" && item.isVertical ? "eaVert" : "horz");
  const inset = { t: 0, r: 0, b: 0, l: 0, ...item.textInset };
  return (
    <section className="p-4">
      {item.type === "shape" && item.shapType === "roundRect" && (
        <div className="mb-3">
          <NumberField
            label="圆角占短边比例（%）"
            min={0}
            max={50}
            value={getRoundRectRadiusRatio(item) * 100}
            onChange={(value) =>
              editor.updateElementProps(
                item.uid,
                buildRoundRectPath(item.width, item.height, value / 100),
              )
            }
          />
        </div>
      )}
      <h2 className="caption">文字布局</h2>
      <div className="grid grid-cols-2 gap-2">
        <SelectField
          label="文字方向"
          value={direction}
          options={{ horz: "横排", eaVert: "竖排", vert270: "竖排 270°" }}
          onChange={(textDirection) => editor.updateElementProps(item.uid, { textDirection })}
        />
        <ToggleField
          label="自动换行"
          value={item.wrap}
          onChange={(wrap) => editor.updateElementProps(item.uid, { wrap })}
        />
        <h3 className="col-span-2 mt-1 text-xs text-secondary">文本框内边距</h3>
        {(Object.keys(edges) as (keyof typeof edges)[]).map((key) => (
          <NumberField
            key={key}
            label={edges[key] + "内边距"}
            value={inset[key]}
            min={0}
            onChange={(value) =>
              editor.updateElementProps(item.uid, { textInset: { ...inset, [key]: value } })
            }
          />
        ))}
      </div>
    </section>
  );
}
