import type { EditableElement } from "@kit/pptx";
import {
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  Crop,
  ImageUp,
  RotateCcw,
} from "lucide-react";
import { useRef } from "react";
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
  const replaceInput = useRef<HTMLInputElement>(null);
  const single = editor.selectedElements.length === 1 ? editor.selectedElements[0] : undefined;
  if (!isStylable(single)) {
    return <span className="text-xs text-secondary">选择单个元素可调整填充、边框与垂直对齐</span>;
  }

  const disabled = !!single.locked;
  const isTextOrShape = single.type === "text" || single.type === "shape";
  const isImage = single.type === "image";
  const borderWidth = single.borderWidth ?? 0;
  const borderType = single.borderType ?? "solid";
  const borderColor = toHexColor(single.borderColor, "#334155");

  async function replaceSelectedImage(file: File) {
    if (!single || single.type !== "image") return;
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      editor.replaceImage(
        single.uid,
        { url, width: img.naturalWidth, height: img.naturalHeight },
        "keep-box",
      );
    } catch {
      URL.revokeObjectURL(url);
    }
  }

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
      {isImage && (
        <div className="cluster border-l border-border pl-2">
          <input
            ref={replaceInput}
            type="file"
            hidden
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void replaceSelectedImage(file);
              e.target.value = "";
            }}
          />
          <ToolbarButton
            label="替换图片"
            icon={ImageUp}
            disabled={disabled}
            onClick={() => replaceInput.current?.click()}
          >
            替换
          </ToolbarButton>
          <ToolbarButton
            label="裁切图片"
            icon={Crop}
            disabled={disabled}
            aria-pressed={editor.cropElementId === single.uid}
            onClick={() =>
              editor.cropElementId === single.uid
                ? editor.finishImageCrop(true)
                : editor.startImageCrop(single.uid)
            }
          >
            {editor.cropElementId === single.uid ? "完成裁切" : "裁切"}
          </ToolbarButton>
          {single.rect && (
            <ToolbarButton
              label="重置裁切"
              icon={RotateCcw}
              disabled={disabled}
              onClick={() => editor.setImageCrop(single.uid, undefined)}
            />
          )}
        </div>
      )}
    </div>
  );
}
