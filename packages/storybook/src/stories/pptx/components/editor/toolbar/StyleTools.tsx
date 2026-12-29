import type { EditableElement } from "@kit/pptx";
import {
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
} from "lucide-react";
import { ToolbarButton } from "../../../../../components/ui/ToolbarButton.js";
import type { EditorProps } from "../Toolbar.js";
import { applyHexAlpha, extractHexAlpha, toHexColor } from "./color.js";

type StylableElement = Extract<EditableElement, { type: "text" | "shape" | "image" }>;

function isStylable(item: EditableElement | undefined): item is StylableElement {
  return !!item && (item.type === "text" || item.type === "shape" || item.type === "image");
}

function readFillHex(item: Extract<EditableElement, { type: "text" | "shape" }>) {
  if (item.fill?.type === "color" && item.fill.value) {
    return toHexColor(item.fill.value, "#ffffff");
  }
  return "#ffffff";
}

function readFillAlpha(item: Extract<EditableElement, { type: "text" | "shape" }>) {
  if (item.fill?.type === "color") return extractHexAlpha(item.fill.value);
  return 1;
}

export function StyleTools({ editor }: EditorProps) {
  const single = editor.selectedElements.length === 1 ? editor.selectedElements[0] : undefined;
  if (!isStylable(single)) {
    return <span className="text-xs text-secondary">选择单个元素可调整填充、边框与垂直对齐</span>;
  }

  const disabled = !!single.locked;
  const isTextOrShape = single.type === "text" || single.type === "shape";
  const borderWidth = single.borderWidth ?? 0;
  const borderType = single.borderType ?? "solid";
  const borderColor = toHexColor(single.borderColor, "#334155");

  return (
    <div className="cluster flex-wrap gap-2">
      {isTextOrShape && (
        <label className="cluster text-xs text-secondary">
          填充
          <input
            type="color"
            aria-label="元素填充色"
            disabled={disabled}
            className="size-7 cursor-pointer rounded border border-border bg-card p-0.5 disabled:cursor-default disabled:opacity-40"
            value={readFillHex(single)}
            onChange={(e) =>
              editor.updateElementProps(single.uid, {
                fill: {
                  type: "color",
                  value: applyHexAlpha(e.target.value, readFillAlpha(single)),
                },
              })
            }
          />
        </label>
      )}

      {isTextOrShape && (
        <ToolbarButton
          label="无填充"
          disabled={disabled}
          onClick={() =>
            editor.updateElementProps(single.uid, {
              fill: { type: "color", value: "" },
            })
          }
        >
          无填充
        </ToolbarButton>
      )}

      <label className="cluster text-xs text-secondary">
        边框
        <input
          type="color"
          aria-label="边框颜色"
          disabled={disabled}
          className="size-7 cursor-pointer rounded border border-border bg-card p-0.5 disabled:cursor-default disabled:opacity-40"
          value={borderColor}
          onChange={(e) =>
            editor.updateElementProps(single.uid, {
              borderColor: e.target.value,
              borderWidth: borderWidth > 0 ? borderWidth : 1,
            })
          }
        />
      </label>

      <select
        className="field w-18 disabled:opacity-50"
        aria-label="边框粗细"
        disabled={disabled}
        value={borderWidth}
        onChange={(e) =>
          editor.updateElementProps(single.uid, {
            borderWidth: Number(e.target.value),
            borderColor: single.borderColor || borderColor,
          })
        }
      >
        {[0, 1, 2, 3, 4, 6, 8].map((w) => (
          <option key={w} value={w}>
            {w === 0 ? "无边框" : `${w}px`}
          </option>
        ))}
      </select>

      <select
        className="field w-18 disabled:opacity-50"
        aria-label="边框线型"
        disabled={disabled || borderWidth === 0}
        value={borderType}
        onChange={(e) =>
          editor.updateElementProps(single.uid, {
            borderType: e.target.value as "solid" | "dashed" | "dotted",
          })
        }
      >
        <option value="solid">实线</option>
        <option value="dashed">虚线</option>
        <option value="dotted">点线</option>
      </select>

      {isTextOrShape && (
        <div className="cluster border-l border-border pl-2">
          <ToolbarButton
            label="顶端垂直对齐"
            icon={AlignVerticalJustifyStart}
            disabled={disabled}
            aria-pressed={(single.vAlign || "up") === "up"}
            onClick={() => editor.updateElementProps(single.uid, { vAlign: "up" })}
          />
          <ToolbarButton
            label="居中垂直对齐"
            icon={AlignVerticalJustifyCenter}
            disabled={disabled}
            aria-pressed={single.vAlign === "mid"}
            onClick={() => editor.updateElementProps(single.uid, { vAlign: "mid" })}
          />
          <ToolbarButton
            label="底端垂直对齐"
            icon={AlignVerticalJustifyEnd}
            disabled={disabled}
            aria-pressed={single.vAlign === "down"}
            onClick={() => editor.updateElementProps(single.uid, { vAlign: "down" })}
          />
        </div>
      )}
    </div>
  );
}
