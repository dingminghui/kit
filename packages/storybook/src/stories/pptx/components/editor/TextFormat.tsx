import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Eraser,
  Italic,
  Strikethrough,
  Underline,
} from "lucide-react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import type { EditorProps } from "./Toolbar.js";
import { toHexColor } from "./toolbar/color.js";
import { buildFontOptions, TEXT_SIZES } from "./toolbar/TextTools.js";

export function TextFormat({ editor }: EditorProps) {
  const format = editor.textFormat;
  if (!format) return <p className="text-xs text-secondary">双击文本框后可设置文字格式</p>;
  const currentFont = format.fontFamily.replace(/^['"]|['"]$/g, "").trim();
  const fonts = buildFontOptions(editor.presentation.usedFonts, currentFont);
  return (
    <div className="space-y-2" data-pptx-keep-text-edit="">
      <div className="cluster">
        <select
          className="field min-w-0 flex-1"
          aria-label="字体"
          value={currentFont}
          onChange={(e) => editor.setFontFamily(e.target.value)}
        >
          <option value="">默认字体</option>
          {fonts.map((font) => (
            <option key={font.value} value={font.value}>
              {font.label}
            </option>
          ))}
        </select>
        <select
          className="field w-16"
          aria-label="字号"
          value={format.fontSize}
          onChange={(e) => editor.setFontSize(Number(e.target.value))}
        >
          {[...new Set([...TEXT_SIZES, format.fontSize])]
            .sort((a, b) => a - b)
            .map((s) => (
              <option key={s}>{s}</option>
            ))}
        </select>
      </div>
      <div className="cluster flex-wrap">
        <input
          type="color"
          aria-label="文字颜色"
          className="size-7 cursor-pointer rounded border border-border bg-card p-0.5"
          value={toHexColor(format.color, "#000000")}
          onChange={(e) => editor.setTextColor(e.target.value)}
        />
        <input
          type="color"
          aria-label="文字高亮色"
          className="size-7 cursor-pointer rounded border border-border bg-card p-0.5"
          value={toHexColor(format.highlight, "#fff59d")}
          onChange={(e) => editor.setTextHighlight(e.target.value)}
        />
        <ToolbarButton
          label="清除高亮"
          icon={Eraser}
          disabled={!format.highlight}
          onClick={() => editor.setTextHighlight("")}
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
        <ToolbarButton
          label="删除线"
          icon={Strikethrough}
          aria-pressed={format.strike}
          onClick={editor.toggleStrike}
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
        <ToolbarButton
          label="两端对齐"
          icon={AlignJustify}
          aria-pressed={format.align === "justify"}
          onClick={() => editor.setTextAlign("justify")}
        />
        <ToolbarButton className="ml-auto" label="完成" onClick={editor.finishTextEdit} />
      </div>
    </div>
  );
}
