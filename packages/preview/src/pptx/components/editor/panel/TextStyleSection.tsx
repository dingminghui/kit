import type { ChainedCommands, Editor } from "@tiptap/react";
import { useEditor, useEditorState } from "@tiptap/react";
import type { LucideIcon } from "lucide-react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  Bold,
  Italic,
  List,
  ListOrdered,
  Strikethrough,
  Underline,
} from "lucide-react";
import { useMemo } from "react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import type { TextElement } from "../../../types.js";
import { formattedContent, textOptions } from "../../../utils/richText.js";
import type { Workspace } from "../PptxEditorProvider.js";
import { ColorField, NumberField, Section, ThemeSwatches } from "./Fields.js";

type Format = (chain: ChainedCommands) => ChainedCommands;
const marks: [string, string, LucideIcon, Format][] = [
  ["bold", "加粗", Bold, (c) => c.toggleBold()],
  ["italic", "斜体", Italic, (c) => c.toggleItalic()],
  ["underline", "下划线", Underline, (c) => c.toggleUnderline()],
  ["strike", "删除线", Strikethrough, (c) => c.toggleStrike()],
  ["bulletList", "无序列表", List, (c) => c.toggleBulletList()],
  ["orderedList", "有序列表", ListOrdered, (c) => c.toggleOrderedList()],
];
const alignment: [string, string, LucideIcon][] = [
  ["left", "左对齐", AlignLeft],
  ["center", "居中对齐", AlignCenter],
  ["right", "右对齐", AlignRight],
  ["justify", "两端对齐", AlignJustify],
];
const vertical: [string, string, LucideIcon][] = [
  ["top", "顶端对齐", AlignVerticalJustifyStart],
  ["mid", "垂直居中", AlignVerticalJustifyCenter],
  ["down", "底端对齐", AlignVerticalJustifyEnd],
];
const defaultFonts = [
  "Microsoft YaHei",
  "PingFang SC",
  "Source Han Sans SC",
  "SimSun",
  "Calibri",
  "Arial",
  "Georgia",
];
const lineHeights = [
  { value: "", label: "默认" },
  { value: "1", label: "1.0" },
  { value: "1.15", label: "1.15" },
  { value: "1.25", label: "1.25" },
  { value: "1.5", label: "1.5" },
  { value: "1.75", label: "1.75" },
  { value: "2", label: "2.0" },
];

interface TextProps {
  workspace: Workspace;
  item: TextElement;
}

function TextControls({
  workspace,
  item,
  instance,
  whole = false,
}: TextProps & { instance: Editor; whole?: boolean }) {
  const fonts = useMemo(() => {
    const merged = new Set<string>([...workspace.editor.presentation.usedFonts, ...defaultFonts]);
    return [...merged].filter(Boolean);
  }, [workspace.editor.presentation.usedFonts]);

  const state = useEditorState({
    editor: instance,
    selector: () => {
      const editor = instance;
      const attrs = editor.getAttributes("textStyle");
      const rawFont = (attrs.fontFamily as string | undefined) ?? "";
      const primaryFont =
        rawFont
          .split(",")[0]
          ?.trim()
          .replace(/^['"]|['"]$/g, "") ?? "";
      return {
        fontFamily: primaryFont,
        lineHeight: (attrs.lineHeight as string | undefined) ?? "",
        fontSize: parseFloat(attrs.fontSize) || 12,
        color: attrs.color as string | undefined,
        align: editor.getAttributes("paragraph").textAlign || "left",
        active: marks.map(([name]) => editor.isActive(name)),
      };
    },
  });

  function apply(format: Format) {
    const chain = instance.chain();
    if (whole) chain.selectAll();
    else chain.focus(undefined, { scrollIntoView: false });
    if (format(chain).run() && whole) {
      workspace.update(item.uid, { content: formattedContent(instance) });
    }
  }

  return (
    <Section title="文字">
      <div className="grid grid-cols-2 gap-2">
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-xs text-muted-foreground">字体</span>
          <select
            aria-label="字体"
            value={state.fontFamily}
            onChange={(event) => {
              const value = event.currentTarget.value;
              apply((chain) => (value ? chain.setFontFamily(value) : chain.unsetFontFamily()));
            }}
            className="h-8 min-w-0 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">默认字体</option>
            {state.fontFamily && !fonts.includes(state.fontFamily) && (
              <option value={state.fontFamily}>{state.fontFamily}</option>
            )}
            {fonts.map((font) => (
              <option key={font} value={font}>
                {font}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-xs text-muted-foreground">行距</span>
          <select
            aria-label="行距"
            value={state.lineHeight}
            onChange={(event) => {
              const value = event.currentTarget.value;
              apply((chain) => (value ? chain.setLineHeight(value) : chain.unsetLineHeight()));
            }}
            className="h-8 min-w-0 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {lineHeights.map((option) => (
              <option key={option.value || "default"} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label="字号 (px)"
          value={state.fontSize}
          min={1}
          onChange={(size) => apply((chain) => chain.setFontSize(size + "px"))}
        />
        <ColorField
          label="字色"
          value={state.color}
          onChange={(color) => apply((chain) => chain.setColor(color))}
        />
      </div>
      <div onMouseDown={(event) => event.preventDefault()} className="space-y-2">
        <ThemeSwatches
          label="字色"
          colors={workspace.editor.presentation.themeColors}
          onChange={(color) => apply((chain) => chain.setColor(color))}
        />
        <div className="flex flex-wrap gap-1">
          {marks.map(([name, label, Icon, format], index) => (
            <ToolbarButton
              key={name}
              label={label}
              active={state.active[index]}
              onClick={() => apply(format)}
            >
              <Icon />
            </ToolbarButton>
          ))}
        </div>
        <div className="flex flex-wrap gap-0.5">
          {alignment.map(([value, label, Icon]) => (
            <ToolbarButton
              key={value}
              label={label}
              active={state.align === value}
              onClick={() => apply((chain) => chain.setTextAlign(value))}
            >
              <Icon />
            </ToolbarButton>
          ))}
          <span className="mx-1 h-5 w-px self-center bg-border" />
          {vertical.map(([value, label, Icon]) => (
            <ToolbarButton
              key={value}
              label={label}
              active={item.vAlign === value}
              onClick={() => workspace.update(item.uid, { vAlign: value })}
            >
              <Icon />
            </ToolbarButton>
          ))}
        </div>
      </div>
    </Section>
  );
}

function WholeTextControls(props: TextProps) {
  const { content } = props.item;
  const options = useMemo(() => textOptions(content), [content]);
  const instance = useEditor({ ...options, immediatelyRender: false }, [content]);
  if (!instance) return null;
  return <TextControls {...props} instance={instance} whole />;
}

export function TextStyleSection(props: TextProps) {
  const active = props.workspace.canvas.session.activeEditor;
  if (active) return <TextControls {...props} instance={active} />;
  return <WholeTextControls {...props} />;
}
