import type { TextElement } from "@kit/pptx";
import { ColorField, NumberField, SelectField } from "./Fields.js";

type Gradient = Extract<TextElement["fill"], { type: "gradient" }>["value"];

export function GradientFields({
  value,
  onChange,
}: {
  value: Gradient;
  onChange: (value: Gradient) => void;
}) {
  const stops = [...value.colors].sort((a, b) => parseFloat(a.pos) - parseFloat(b.pos));
  if (!stops.length) stops.push({ pos: "0%", color: "#000000" });
  if (stops.length === 1) stops.push({ pos: "100%", color: "#ffffff" });
  function changeStop(index: number, color: string) {
    const colors = stops.map((stop, i) => (i === index ? { ...stop, color } : stop));
    onChange({ ...value, colors });
  }
  const last = stops.length - 1;
  return (
    <>
      <SelectField
        label="渐变类型"
        value={value.path}
        options={{ line: "线性", circle: "径向" }}
        onChange={(path) => onChange({ ...value, path })}
      />
      {value.path === "line" && (
        <div className="col-span-2">
          <NumberField
            label="渐变角度（°）"
            value={value.rot}
            onChange={(rot) => onChange({ ...value, rot })}
          />
        </div>
      )}
      <ColorField
        label="起始色"
        value={stops[0].color}
        onChange={(color) => changeStop(0, color)}
      />
      <ColorField
        label="结束色"
        value={stops[last].color}
        onChange={(color) => changeStop(last, color)}
      />
    </>
  );
}
