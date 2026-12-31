import type { TextElement } from "@kit/pptx";
import { Opacity } from "../Opacity.js";
import { applyHexAlpha, extractHexAlpha } from "../toolbar/color.js";
import type { TextPanelProps } from "./Fields.js";
import { ColorField, SelectField } from "./Fields.js";
import { GradientFields } from "./GradientFields.js";

type Fill = TextElement["fill"];
const modes = { none: "无填充", color: "纯色", gradient: "渐变", pattern: "图案" };
const patterns = {
  horz: "水平线",
  vert: "垂直线",
  cross: "十字网格",
  diagCross: "斜网格",
  upDiag: "上斜线",
  dnDiag: "下斜线",
  wave: "波浪",
  divot: "凹点",
};

function fillMode(fill: Fill) {
  if (
    !fill ||
    (fill.type === "color" &&
      (!fill.value || fill.value === "transparent" || fill.value === "none"))
  )
    return "none";
  return fill.type;
}

function makeFill(mode: string, color: string): Fill {
  switch (mode) {
    case "gradient":
      return {
        type: "gradient",
        value: {
          path: "line",
          rot: 0,
          colors: [
            { pos: "0%", color },
            { pos: "100%", color: "#ffffff" },
          ],
        },
      };
    case "pattern":
      return {
        type: "pattern",
        value: { type: "cross", foregroundColor: color, backgroundColor: "#ffffff" },
      };
    case "color":
      return { type: "color", value: color };
    default:
      return { type: "color", value: "" };
  }
}

export function FillPanel({ item, editor }: TextPanelProps) {
  const { fill } = item;
  const mode = fillMode(fill);
  const accent = editor.presentation.themeColors[4] || "#4472c4";
  function update(fill: Fill) {
    editor.updateElementProps(item.uid, { fill });
  }
  function changeMode(next: string) {
    const color = mode === "color" && fill.type === "color" ? fill.value : accent;
    update(makeFill(next, color));
  }
  return (
    <section className="grid grid-cols-2 gap-2 p-4">
      <SelectField
        label="填充类型"
        value={mode}
        options={mode === "image" ? { ...modes, image: "图片" } : modes}
        onChange={changeMode}
      />
      {mode === "color" && fill.type === "color" && (
        <>
          <div className="col-span-2">
            <ColorField
              label="填充颜色"
              value={fill.value}
              onChange={(value) => update({ type: "color", value })}
            />
          </div>
          <Opacity
            name="填充"
            opacity={extractHexAlpha(fill.value)}
            change={(alpha) => update({ type: "color", value: applyHexAlpha(fill.value, alpha) })}
          />
        </>
      )}
      {fill?.type === "gradient" && (
        <GradientFields
          value={fill.value}
          onChange={(value) => update({ type: "gradient", value })}
        />
      )}
      {fill?.type === "pattern" && (
        <>
          <SelectField
            label="预设图案"
            value={fill.value.type}
            options={patterns}
            onChange={(type) => update({ ...fill, value: { ...fill.value, type } })}
          />
          <ColorField
            label="前景色"
            value={fill.value.foregroundColor}
            onChange={(foregroundColor) =>
              update({ ...fill, value: { ...fill.value, foregroundColor } })
            }
          />
          <ColorField
            label="背景色"
            value={fill.value.backgroundColor}
            onChange={(backgroundColor) =>
              update({ ...fill, value: { ...fill.value, backgroundColor } })
            }
          />
        </>
      )}
    </section>
  );
}
