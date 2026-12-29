import { Ban } from "lucide-react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import type { ElementPropsPatch, TextElement } from "../../../types.js";
import { ColorField, NumberField, Section } from "./Fields.js";

export function AppearanceSection({
  item,
  update,
}: {
  item: TextElement;
  update: (props: ElementPropsPatch) => void;
}) {
  const color = item.fill?.type === "color" ? item.fill.value : undefined;
  return (
    <Section title="外观">
      <ColorField
        label="填充色"
        value={color}
        onChange={(value) => {
          const fill = { type: "color" as const, value };
          if (item.type === "shape") update({ fill, strokeOnly: false });
          else update({ fill });
        }}
      />
      <ToolbarButton
        label="无填充"
        className="gap-1"
        active={!item.fill || color === "transparent" || color === "none"}
        onClick={() => update({ fill: { type: "color", value: "transparent" } })}
      >
        <Ban />
        无填充
      </ToolbarButton>
      <ColorField
        label="边框色"
        value={item.borderColor}
        onChange={(borderColor) => update({ borderColor, borderWidth: item.borderWidth || 1 })}
      />
      <NumberField
        label="线宽"
        min={0}
        value={item.borderWidth || 0}
        onChange={(borderWidth) => update({ borderWidth })}
      />
      <label className="flex items-center justify-between">
        边框样式
        <select
          className="h-8 rounded-md border border-input bg-background px-2"
          value={item.borderType}
          onChange={(event) => {
            const borderType = event.target.value;
            if (borderType === "solid" || borderType === "dashed" || borderType === "dotted")
              update({ borderType, borderStrokeDasharray: "" });
          }}
        >
          <option value="solid">实线</option>
          <option value="dashed">虚线</option>
          <option value="dotted">点线</option>
        </select>
      </label>
    </Section>
  );
}
