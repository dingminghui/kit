import type { Editor } from "@tiptap/react";
import { formattedContent } from "../utils/richText.js";
import type { AttachTextEditor, PptxTextFormatState, UsePptxEditorOptions } from "./types.js";

export const PPTX_KEEP_TEXT_EDIT_ATTR = "data-pptx-keep-text-edit";

function readFormat(editor: Editor): PptxTextFormatState {
  const attrs = editor.getAttributes("textStyle");
  return {
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    underline: editor.isActive("underline"),
    strike: editor.isActive("strike"),
    color: attrs.color ?? null,
    highlight: attrs.backgroundColor ?? null,
    fontSize: parseFloat(attrs.fontSize) || 12,
    fontFamily: attrs.fontFamily ?? "",
    align: editor.getAttributes("paragraph").textAlign ?? "left",
  };
}

export function createTextSession(
  options: () => UsePptxEditorOptions,
  publish: () => void,
  save: (id: string, html: string) => void,
) {
  let editingElementId: string | null = null;
  let activeTextEditor: Editor | null = null;
  let textFormat: PptxTextFormatState | null = null;
  let initial: Editor["state"]["doc"] | undefined;

  function refresh() {
    if (!activeTextEditor) return;
    const format = readFormat(activeTextEditor);
    if (textFormat && Object.entries(format).every(([k, v]) => Reflect.get(textFormat!, k) === v))
      return;
    textFormat = format;
    publish();
    options().onTextFormatChange?.(format);
  }
  function finishTextEdit() {
    const id = editingElementId;
    if (!id) return;
    const editor = activeTextEditor;
    editor?.off("transaction", refresh);
    editingElementId = null;
    activeTextEditor = null;
    textFormat = null;
    if (editor && !editor.isDestroyed && initial && !initial.eq(editor.state.doc)) {
      save(id, formattedContent(editor));
    }
    initial = undefined;
    publish();
    options().onTextFormatChange?.(null);
    options().onTextEditEnd?.(id);
  }
  const attachTextEditor: AttachTextEditor = (editor, uid) => {
    if (uid !== editingElementId) return;
    activeTextEditor = editor;
    initial = editor.state.doc;
    editor.on("transaction", refresh);
    refresh();
    return () => {
      if (editor === activeTextEditor) finishTextEdit();
    };
  };
  function start(uid: string) {
    if (uid === editingElementId) return;
    finishTextEdit();
    editingElementId = uid;
    publish();
    options().onTextEditStart?.(uid);
  }
  function chain() {
    return activeTextEditor?.chain().focus(undefined, { scrollIntoView: false });
  }
  return {
    start,
    snapshot: () => ({ editingElementId, activeTextEditor, textFormat }),
    actions: {
      attachTextEditor,
      finishTextEdit,
      toggleBold() {
        chain()?.toggleBold().run();
      },
      toggleItalic() {
        chain()?.toggleItalic().run();
      },
      toggleUnderline() {
        chain()?.toggleUnderline().run();
      },
      toggleStrike() {
        chain()?.toggleStrike().run();
      },
      setTextColor(color: string) {
        if (color) chain()?.setColor(color).run();
        else chain()?.unsetColor().run();
      },
      setTextHighlight(color: string) {
        if (color) chain()?.setBackgroundColor(color).run();
        else chain()?.unsetBackgroundColor().run();
      },
      setFontSize(pt: number) {
        if (Number.isFinite(pt) && pt > 0)
          chain()
            ?.setFontSize(pt + "px")
            .run();
      },
      setFontFamily(family: string) {
        if (family) chain()?.setFontFamily(family).run();
        else chain()?.unsetFontFamily().run();
      },
      setTextAlign(align: string) {
        chain()?.setTextAlign(align).run();
      },
    },
  };
}
