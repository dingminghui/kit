import type { EditableElement } from "@kit/pptx";
import type { EditorProps } from "../Toolbar.js";
import { SelectField } from "./Fields.js";

const masks = {
  rect: "矩形",
  roundRect: "圆角矩形",
  ellipse: "椭圆",
  triangle: "三角形",
  rtTriangle: "直角三角形",
  diamond: "菱形",
  parallelogram: "平行四边形",
  trapezoid: "梯形",
  pentagon: "五边形",
  hexagon: "六边形",
  octagon: "八边形",
  homePlate: "箭头五边形",
  chevron: "燕尾箭头",
  rightArrow: "右箭头",
  round1Rect: "单圆角矩形",
  round2SameRect: "同侧双圆角矩形",
  round2DiagRect: "对角双圆角矩形",
  snip1Rect: "单切角矩形",
  snip2SameRect: "同侧双切角矩形",
  snip2DiagRect: "对角双切角矩形",
};

type ImageProps = EditorProps & { item: Extract<EditableElement, { type: "image" }> };

export function ImageMaskPanel({ item, editor }: ImageProps) {
  return (
    <fieldset disabled={item.locked} className="min-w-0 p-4 disabled:opacity-60">
      <SelectField
        label="图片遮罩"
        value={item.geom || "rect"}
        options={masks}
        onChange={(geom) => editor.updateElementProps(item.uid, { geom })}
      />
    </fieldset>
  );
}
