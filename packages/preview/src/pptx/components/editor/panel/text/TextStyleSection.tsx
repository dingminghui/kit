import type { Editor } from "@tiptap/react";
import { useEditor, useEditorState } from "@tiptap/react";
import { useMemo } from "react";
import type { TextElement } from "../../../../types.js";
import { formattedContent, textOptions } from "../../../../utils/richText.js";
import type { Workspace } from "../../PptxEditorProvider.js";
import { ColorField, NumberField, Section } from "../Fields.js";
import { TextFontControls } from "./TextFontControls.js";
import { TextFormatBar } from "./TextFormatBar.js";
import type { TextFormat } from "./textStyleOptions.js";
import { DEFAULT_FONTS, TEXT_MARKS } from "./textStyleOptions.js";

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
    const merged = new Set<string>([...workspace.editor.presentation.usedFonts, ...DEFAULT_FONTS]);
    return [...merged].filter(Boolean);
  }, [workspace.editor.presentation.usedFonts]);

  const state = useEditorState({
    editor: instance,
    selector: () => {
      const attrs = instance.getAttributes("textStyle");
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
        align: instance.getAttributes("paragraph").textAlign || "left",
        active: TEXT_MARKS.map(([name]) => instance.isActive(name)),
      };
    },
  });

  function apply(format: TextFormat) {
    const chain = instance.chain();
    if (whole) chain.selectAll();
    else chain.focus(undefined, { scrollIntoView: false });
    if (format(chain).run() && whole) {
      workspace.update(item.uid, { content: formattedContent(instance) });
    }
  }

  return (
    <Section title="文字">
      <TextFontControls
        fonts={fonts}
        fontFamily={state.fontFamily}
        lineHeight={state.lineHeight}
        onFontChange={(value) =>
          apply((chain) => (value ? chain.setFontFamily(value) : chain.unsetFontFamily()))
        }
        onLineHeightChange={(value) =>
          apply((chain) => (value ? chain.setLineHeight(value) : chain.unsetLineHeight()))
        }
      />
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
      <TextFormatBar
        themeColors={workspace.editor.presentation.themeColors}
        activeMarks={state.active}
        align={state.align}
        vAlign={item.vAlign}
        onApply={apply}
        onVerticalAlign={(value) => workspace.update(item.uid, { vAlign: value })}
      />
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
