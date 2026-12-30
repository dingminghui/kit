import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Eraser,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  Strikethrough,
  Subscript,
  Superscript,
  Underline,
} from "lucide-react";
import { useState } from "react";
import { ToolbarButton } from "../../../../../components/ui/ToolbarButton.js";
import type { EditorProps } from "../Toolbar.js";
import { toHexColor } from "./color.js";

export const TEXT_SIZES = [10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 42, 48, 56, 64, 72];
export const LINE_HEIGHTS = [1, 1.15, 1.2, 1.4, 1.5, 1.75, 2];
export const LETTER_SPACINGS = [0, 0.5, 1, 2, 4, 6];
export interface FontOption {
  value: string;
  label: string;
}

// 对齐后端 PPT-safe 预装字体白名单，避免写入单平台独占字体。
export const PRESET_FONTS: readonly FontOption[] = [
  { value: "Microsoft YaHei", label: "微软雅黑 (Microsoft YaHei)" },
  { value: "SimHei", label: "黑体 (SimHei)" },
  { value: "SimSun", label: "宋体 (SimSun)" },
  { value: "FangSong", label: "仿宋 (FangSong)" },
  { value: "KaiTi", label: "楷体 (KaiTi)" },
  { value: "Arial", label: "Arial" },
  { value: "Calibri", label: "Calibri" },
  { value: "Segoe UI", label: "Segoe UI" },
  { value: "Verdana", label: "Verdana" },
  { value: "Trebuchet MS", label: "Trebuchet MS" },
  { value: "Times New Roman", label: "Times New Roman" },
  { value: "Georgia", label: "Georgia" },
  { value: "Cambria", label: "Cambria" },
  { value: "Palatino", label: "Palatino" },
  { value: "Garamond", label: "Garamond" },
  { value: "Consolas", label: "Consolas" },
  { value: "Courier New", label: "Courier New" },
  { value: "Impact", label: "Impact" },
  { value: "Arial Black", label: "Arial Black" },
];

export function buildFontOptions(usedFonts: string[], currentFont: string): FontOption[] {
  const options: FontOption[] = [...PRESET_FONTS];
  const seen = new Set(PRESET_FONTS.map((item) => item.value.toLowerCase()));
  const appendExtra = (raw: string) => {
    const cleaned = raw.replace(/^['"]|['"]$/g, "").trim();
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    options.push({ value: cleaned, label: cleaned });
  };
  for (const font of usedFonts) appendExtra(font);
  appendExtra(currentFont);
  return options;
}

function hasEditableTextSelection(editor: EditorProps["editor"]) {
  return editor.selectedElements.some(
    (item) => !item.locked && (item.type === "text" || item.type === "shape"),
  );
}

export function TextTools({ editor }: EditorProps) {
  const format = editor.textFormat;
  const inlineOnly = !format;
  const disabled = !format && !hasEditableTextSelection(editor);
  const currentFont = format?.fontFamily.replace(/^['"]|['"]$/g, "").trim() ?? "";
  const currentSize = format?.fontSize ?? 16;
  const currentLineHeight = format?.lineHeight ?? "";
  const currentSpacing = format?.letterSpacing ?? "";
  const fonts = buildFontOptions(editor.presentation.usedFonts, currentFont);
  const sizes = [...new Set([...TEXT_SIZES, currentSize])].sort((a, b) => a - b);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");

  function openLinkEditor() {
    setLinkValue(format?.link ?? "https://");
    setLinkOpen((prev) => !prev);
  }

  function applyLink() {
    editor.setLink(linkValue.trim() || null);
    setLinkOpen(false);
  }

  return (
    <div className="cluster relative border-r border-border pr-2" data-pptx-keep-text-edit="">
      <select
        className="field max-w-36 disabled:opacity-50"
        aria-label="字体"
        disabled={disabled}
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
        className="field w-18 disabled:opacity-50"
        aria-label="字号"
        disabled={disabled}
        value={currentSize}
        onChange={(e) => editor.setFontSize(Number(e.target.value))}
      >
        {sizes.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>

      <ToolbarButton
        label="加粗"
        icon={Bold}
        disabled={disabled}
        aria-pressed={!!format?.bold}
        onClick={editor.toggleBold}
      />
      <ToolbarButton
        label="斜体"
        icon={Italic}
        disabled={disabled}
        aria-pressed={!!format?.italic}
        onClick={editor.toggleItalic}
      />
      <ToolbarButton
        label="下划线"
        icon={Underline}
        disabled={disabled}
        aria-pressed={!!format?.underline}
        onClick={editor.toggleUnderline}
      />
      <ToolbarButton
        label="删除线"
        icon={Strikethrough}
        disabled={disabled}
        aria-pressed={!!format?.strike}
        onClick={editor.toggleStrike}
      />
      <ToolbarButton
        label="上标"
        icon={Superscript}
        disabled={inlineOnly}
        aria-pressed={!!format?.superscript}
        onClick={editor.toggleSuperscript}
      />
      <ToolbarButton
        label="下标"
        icon={Subscript}
        disabled={inlineOnly}
        aria-pressed={!!format?.subscript}
        onClick={editor.toggleSubscript}
      />

      <label className="cluster text-xs text-secondary">
        字色
        <input
          type="color"
          aria-label="文字颜色"
          disabled={disabled}
          className="size-7 cursor-pointer rounded border border-border bg-card p-0.5 disabled:cursor-default disabled:opacity-40"
          value={toHexColor(format?.color, "#000000")}
          onChange={(e) => editor.setTextColor(e.target.value)}
        />
      </label>

      <label className="cluster text-xs text-secondary">
        高亮
        <input
          type="color"
          aria-label="文字高亮色"
          disabled={disabled}
          className="size-7 cursor-pointer rounded border border-border bg-card p-0.5 disabled:cursor-default disabled:opacity-40"
          value={toHexColor(format?.highlight, "#fff59d")}
          onChange={(e) => editor.setTextHighlight(e.target.value)}
        />
      </label>
      <ToolbarButton
        label="清除高亮"
        icon={Eraser}
        disabled={disabled || (!format?.highlight && !hasEditableTextSelection(editor))}
        onClick={() => editor.setTextHighlight("")}
      />

      <ToolbarButton
        label="左对齐"
        icon={AlignLeft}
        disabled={disabled}
        aria-pressed={format?.align === "left"}
        onClick={() => editor.setTextAlign("left")}
      />
      <ToolbarButton
        label="居中"
        icon={AlignCenter}
        disabled={disabled}
        aria-pressed={format?.align === "center"}
        onClick={() => editor.setTextAlign("center")}
      />
      <ToolbarButton
        label="右对齐"
        icon={AlignRight}
        disabled={disabled}
        aria-pressed={format?.align === "right"}
        onClick={() => editor.setTextAlign("right")}
      />
      <ToolbarButton
        label="两端对齐"
        icon={AlignJustify}
        disabled={disabled}
        aria-pressed={format?.align === "justify"}
        onClick={() => editor.setTextAlign("justify")}
      />

      <ToolbarButton
        label="无序列表"
        icon={List}
        disabled={inlineOnly}
        aria-pressed={format?.list === "bullet"}
        onClick={editor.toggleBulletList}
      />
      <ToolbarButton
        label="有序列表"
        icon={ListOrdered}
        disabled={inlineOnly}
        aria-pressed={format?.list === "ordered"}
        onClick={editor.toggleOrderedList}
      />
      <ToolbarButton
        label="增加缩进"
        icon={IndentIncrease}
        disabled={inlineOnly || !format?.list}
        onClick={editor.indentList}
      />
      <ToolbarButton
        label="减少缩进"
        icon={IndentDecrease}
        disabled={inlineOnly || !format?.list}
        onClick={editor.outdentList}
      />

      <select
        className="field w-20 disabled:opacity-50"
        aria-label="行距"
        disabled={disabled}
        value={currentLineHeight === "" ? "" : String(currentLineHeight)}
        onChange={(e) => editor.setLineHeight(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">行距</option>
        {LINE_HEIGHTS.map((val) => (
          <option key={val} value={val}>
            {val}x
          </option>
        ))}
      </select>

      <select
        className="field w-20 disabled:opacity-50"
        aria-label="字间距"
        disabled={disabled}
        value={currentSpacing === "" ? "" : String(currentSpacing)}
        onChange={(e) => editor.setLetterSpacing(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">字距</option>
        {LETTER_SPACINGS.map((val) => (
          <option key={val} value={val}>
            {val}px
          </option>
        ))}
      </select>

      <ToolbarButton
        label="设置超链接"
        icon={Link2}
        disabled={inlineOnly}
        aria-pressed={!!format?.link || linkOpen}
        onClick={openLinkEditor}
      />

      {linkOpen && !inlineOnly && (
        <div
          className="fixed top-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-md border border-border bg-popover p-2 text-xs text-popover-foreground shadow-lg"
          data-pptx-keep-text-edit=""
        >
          <input
            type="url"
            aria-label="链接地址"
            className="field w-60"
            placeholder="https://example.com"
            value={linkValue}
            onChange={(e) => setLinkValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              } else if (e.key === "Escape") {
                setLinkOpen(false);
              }
            }}
          />
          <ToolbarButton label="确认链接" onClick={applyLink}>
            确定
          </ToolbarButton>
          {format?.link && (
            <ToolbarButton
              label="移除链接"
              onClick={() => {
                editor.setLink(null);
                setLinkOpen(false);
              }}
            >
              移除
            </ToolbarButton>
          )}
        </div>
      )}

      {!inlineOnly && (
        <ToolbarButton label="完成编辑" icon={Check} onClick={editor.finishTextEdit}>
          完成
        </ToolbarButton>
      )}
    </div>
  );
}
