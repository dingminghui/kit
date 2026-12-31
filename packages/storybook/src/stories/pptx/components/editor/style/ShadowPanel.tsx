import type { TextPanelProps } from "./Fields.js";
import { ColorField, NumberField, ToggleField } from "./Fields.js";

export function ShadowPanel({ item, editor }: TextPanelProps) {
  const { shadow } = item;
  function update(value: typeof shadow) {
    editor.updateElementProps(item.uid, { shadow: value });
  }
  return (
    <section className="grid grid-cols-2 gap-2 p-4">
      <ToggleField
        label="启用阴影"
        value={!!shadow}
        onChange={(enabled) =>
          update(enabled ? { h: 3, v: 3, blur: 6, color: "#00000066" } : undefined)
        }
      />
      {shadow && (
        <>
          <NumberField
            label="水平偏移"
            value={shadow.h}
            onChange={(h) => update({ ...shadow, h })}
          />
          <NumberField
            label="垂直偏移"
            value={shadow.v}
            onChange={(v) => update({ ...shadow, v })}
          />
          <NumberField
            label="模糊"
            min={0}
            value={shadow.blur}
            onChange={(blur) => update({ ...shadow, blur })}
          />
          <ColorField
            label="阴影颜色"
            value={shadow.color}
            onChange={(color) => update({ ...shadow, color })}
          />
        </>
      )}
    </section>
  );
}
