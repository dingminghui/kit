import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Underline } from "lucide-react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import type { EditorProps } from "./Toolbar.js";

const sizes = [10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 42, 48, 56, 64, 72];

function hex(color: string | null) {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx || !color) return "#000000";
  ctx.fillStyle = color;
  return ctx.fillStyle;
}

export function TextFormat({ editor }: EditorProps) {
  const format = editor.textFormat;
  if (!format) return <p className="text-xs text-secondary">双击文本框后可设置文字格式</p>;
  return (
    <div className="space-y-2" data-pptx-keep-text-edit="">
      <div className="cluster">
        <select
          className="field flex-1"
          aria-label="字号"
          value={format.fontSize}
          onChange={(e) => editor.setFontSize(Number(e.target.value))}
        >
          {[...new Set([...sizes, format.fontSize])]
            .sort((a, b) => a - b)
            .map((s) => (
              <option key={s}>{s}</option>
            ))}
        </select>
        <input
          type="color"
          aria-label="文字颜色"
          className="size-7 cursor-pointer"
          value={hex(format.color)}
          onChange={(e) => editor.setTextColor(e.target.value)}
        />
        <ToolbarButton
          label="加粗"
          icon={Bold}
          aria-pressed={format.bold}
          onClick={editor.toggleBold}
        />
        <ToolbarButton
          label="斜体"
          icon={Italic}
          aria-pressed={format.italic}
          onClick={editor.toggleItalic}
        />
        <ToolbarButton
          label="下划线"
          icon={Underline}
          aria-pressed={format.underline}
          onClick={editor.toggleUnderline}
        />
      </div>
      <div className="cluster">
        <ToolbarButton
          label="左对齐"
          icon={AlignLeft}
          aria-pressed={format.align === "left"}
          onClick={() => editor.setTextAlign("left")}
        />
        <ToolbarButton
          label="居中"
          icon={AlignCenter}
          aria-pressed={format.align === "center"}
          onClick={() => editor.setTextAlign("center")}
        />
        <ToolbarButton
          label="右对齐"
          icon={AlignRight}
          aria-pressed={format.align === "right"}
          onClick={() => editor.setTextAlign("right")}
        />
        <ToolbarButton className="ml-auto" label="完成" onClick={editor.finishTextEdit} />
      </div>
    </div>
  );
}
