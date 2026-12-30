import { EditorContent, useEditor } from "@tiptap/react";
import { useLayoutEffect, useMemo } from "react";
import type { CanvasGestures } from "../../hooks/usePptxCanvasGestures.js";
import type { PptxFontMap, TextElement } from "../../types.js";
import { resolveFontFamily } from "../../utils/fonts.js";
import { textOptions } from "../../utils/richText.js";
import { slideTypography } from "../slide/PptxSlide.js";
import { TextLayout } from "../slide/PptxTextElement.js";

interface InlineProps {
  element: TextElement;
  scale: number;
  fontMap?: PptxFontMap;
  attach: CanvasGestures["attachTextEditor"];
  onExit: () => void;
}

const inlineEditorCss =
  "[data-pptx-inline] .ProseMirror > :first-child { margin-top: 0 !important; }" +
  "[data-pptx-inline] .ProseMirror > :last-child { margin-bottom: 0 !important; }" +
  "[data-pptx-inline] .ProseMirror p:empty { min-height: 1em; min-block-size: 1lh; }";

export function PptxInlineTextEditor({ element, scale, fontMap, attach, onExit }: InlineProps) {
  const { uid, content, left, top, width, height, rotate } = element;
  const options = useMemo(() => textOptions(content, element.wrap), [content, element.wrap]);
  const fontFamily = useMemo(
    () => resolveFontFamily(slideTypography.fontFamily, fontMap),
    [fontMap],
  );
  const editor = useEditor({ ...options, immediatelyRender: false });
  useLayoutEffect(() => {
    if (!editor) return;
    const detach = attach(editor, uid);
    editor.commands.focus("end", { scrollIntoView: false });
    return detach;
  }, [editor, attach, uid]);

  return (
    <div
      data-pptx-inline=""
      style={{
        pointerEvents: "none",
        position: "absolute",
        transformOrigin: "top left",
        ...slideTypography,
        fontFamily,
        left: left * scale,
        top: top * scale,
        width,
        height,
        transform: `scale(${scale})`,
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDownCapture={(event) => {
        if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
        event.preventDefault();
        event.stopPropagation();
        onExit();
      }}
    >
      <style>{inlineEditorCss}</style>
      <div
        style={{
          pointerEvents: "auto",
          position: "relative",
          width: "100%",
          height: "100%",
          boxSizing: "border-box",
          cursor: "text",
          touchAction: "auto",
          userSelect: "text",
          transform: `rotate(${rotate ?? 0}deg)`,
          border:
            element.type === "text" ? `${element.borderWidth}px solid transparent` : undefined,
        }}
      >
        <TextLayout element={element}>
          <EditorContent editor={editor} />
        </TextLayout>
      </div>
    </div>
  );
}
