import type { EditableElement } from "@kit/pptx";
import type { EditorProps } from "./Toolbar.js";

export function Opacity({ editor, item }: EditorProps & { item: EditableElement }) {
  if (item.type === "image")
    return (
      <Slider
        name="图片"
        opacity={item.opacity ?? 1}
        change={(opacity) => editor.updateElementProps(item.uid, { opacity })}
      />
    );
  if (item.type !== "shape" || item.fill?.type !== "color") return null;
  const color = item.fill.value;
  if (!/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(color)) return null;
  const alpha = parseInt(color.slice(7) || "ff", 16) / 255;
  return (
    <Slider
      name="填充"
      opacity={alpha}
      change={(opacity) => {
        const hex = Math.round(opacity * 255)
          .toString(16)
          .padStart(2, "0");
        editor.updateElementProps(item.uid, {
          fill: { type: "color", value: color.slice(0, 7) + hex },
        });
      }}
    />
  );
}

function Slider({
  name,
  opacity,
  change,
}: {
  name: string;
  opacity: number;
  change: (opacity: number) => void;
}) {
  const value = Math.round(opacity * 100);
  return (
    <label className="col-span-2 mt-1 text-xs">
      {name}不透明度 {value}%
      <input
        className="w-full accent-primary"
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(e) => change(e.target.valueAsNumber / 100)}
      />
    </label>
  );
}
