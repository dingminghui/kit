import { EditorContent, useEditor } from "@tiptap/react";
import { useLayoutEffect, useMemo } from "react";
import type { CanvasGestures } from "../../hooks/usePptxCanvasGestures.js";
import type { TextElement } from "../../types.js";
import { textOptions } from "../../utils/richText.js";
import { slideTypography } from "../slide/PptxSlide.js";
import { TextLayout } from "../slide/PptxTextElement.js";

interface InlineProps {
  element: TextElement;
  scale: number;
  attach: CanvasGestures["session"]["attach"];
  onExit: () => void;
}

export function PptxInlineTextEditor({ element, scale, attach, onExit }: InlineProps) {
  const { uid, content, left, top, width, height, rotate, isFlipH, isFlipV } = element;
  const options = useMemo(() => textOptions(content, element.wrap), [content, element.wrap]);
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
      className="pointer-events-none absolute origin-top-left [&_ol]:list-decimal [&_p]:m-0 [&_ul]:list-disc"
      style={{
        ...slideTypography,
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
      <div
        className="pointer-events-auto relative size-full cursor-text touch-auto select-text"
        style={{
          transform: `rotate(${rotate}deg) scale(${isFlipH ? -1 : 1},${isFlipV ? -1 : 1})`,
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
