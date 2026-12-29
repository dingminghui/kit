import type { Editor } from "@tiptap/react";
import { formattedContent } from "../utils/richText.js";
import type { RichTextPatch } from "../utils/richTextPatch.js";
import { safeLink } from "../utils/sanitize.js";
import type { AttachTextEditor, PptxTextFormatState, UsePptxEditorOptions } from "./types.js";

export const PPTX_KEEP_TEXT_EDIT_ATTR = "data-pptx-keep-text-edit";

function readListType(editor: Editor): PptxTextFormatState["list"] {
  if (editor.isActive("bulletList")) return "bullet";
  if (editor.isActive("orderedList")) return "ordered";
  return null;
}

function parseNullableNumber(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const parsed = parseFloat(String(value));
  return Number.isFinite(parsed) ? parsed : null;
}

function readFormat(editor: Editor): PptxTextFormatState {
  const attrs = editor.getAttributes("textStyle");
  const paragraph = editor.getAttributes("paragraph");
  const linkAttrs = editor.getAttributes("link");
  return {
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    underline: editor.isActive("underline"),
    strike: editor.isActive("strike"),
    subscript: editor.isActive("pptxSubscript"),
    superscript: editor.isActive("pptxSuperscript"),
    color: attrs.color ?? null,
    highlight: attrs.backgroundColor ?? null,
    fontSize: parseFloat(attrs.fontSize) || 12,
    fontFamily: attrs.fontFamily ?? "",
    align: paragraph.textAlign ?? "left",
    list: readListType(editor),
    lineHeight: parseNullableNumber(paragraph.rawLineHeight),
    letterSpacing: parseNullableNumber(attrs.letterSpacing),
    link: typeof linkAttrs.href === "string" && linkAttrs.href ? linkAttrs.href : null,
  };
}

export function createTextSession(
  options: () => UsePptxEditorOptions,
  publish: () => void,
  save: (id: string, html: string) => void,
  applyBatch?: (patch: RichTextPatch) => void,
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
  function runOrBatch(runEditor: () => void, patch: RichTextPatch) {
    if (activeTextEditor) runEditor();
    else applyBatch?.(patch);
  }
  return {
    start,
    snapshot: () => ({ editingElementId, activeTextEditor, textFormat }),
    actions: {
      attachTextEditor,
      finishTextEdit,
      toggleBold() {
        runOrBatch(() => chain()?.toggleBold().run(), { bold: true });
      },
      toggleItalic() {
        runOrBatch(() => chain()?.toggleItalic().run(), { italic: true });
      },
      toggleUnderline() {
        runOrBatch(() => chain()?.toggleUnderline().run(), { underline: true });
      },
      toggleStrike() {
        runOrBatch(() => chain()?.toggleStrike().run(), { strike: true });
      },
      toggleSubscript() {
        chain()?.toggleMark("pptxSubscript").run();
      },
      toggleSuperscript() {
        chain()?.toggleMark("pptxSuperscript").run();
      },
      toggleBulletList() {
        chain()?.toggleBulletList().run();
      },
      toggleOrderedList() {
        chain()?.toggleOrderedList().run();
      },
      indentList() {
        chain()?.sinkListItem("listItem").run();
      },
      outdentList() {
        chain()?.liftListItem("listItem").run();
      },
      setTextColor(color: string) {
        runOrBatch(
          () => {
            if (color) chain()?.setColor(color).run();
            else chain()?.unsetColor().run();
          },
          { color: color || null },
        );
      },
      setTextHighlight(color: string) {
        runOrBatch(
          () => {
            if (color) chain()?.setBackgroundColor(color).run();
            else chain()?.unsetBackgroundColor().run();
          },
          { highlight: color || null },
        );
      },
      setFontSize(pt: number) {
        if (!Number.isFinite(pt) || pt <= 0) return;
        runOrBatch(
          () =>
            chain()
              ?.setFontSize(pt + "px")
              .run(),
          { fontSize: pt },
        );
      },
      setFontFamily(family: string) {
        runOrBatch(
          () => {
            if (family) chain()?.setFontFamily(family).run();
            else chain()?.unsetFontFamily().run();
          },
          { fontFamily: family || null },
        );
      },
      setTextAlign(align: string) {
        runOrBatch(() => chain()?.setTextAlign(align).run(), { align });
      },
      setLineHeight(multiple: number | null) {
        const valid =
          multiple !== null && Number.isFinite(multiple) && multiple > 0 ? multiple : null;
        runOrBatch(
          () => {
            chain()
              ?.updateAttributes("paragraph", { rawLineHeight: valid ? String(valid) : null })
              .run();
          },
          { lineHeight: valid },
        );
      },
      setLetterSpacing(px: number | null) {
        const valid = px !== null && Number.isFinite(px) ? px : null;
        runOrBatch(
          () => {
            chain()
              ?.setMark("textStyle", { letterSpacing: valid !== null ? `${valid}px` : null })
              .removeEmptyTextStyle()
              .run();
          },
          { letterSpacing: valid },
        );
      },
      setLink(url: string | null) {
        const cleaned = url ? safeLink(url.trim()) : undefined;
        if (cleaned) chain()?.setLink({ href: cleaned }).run();
        else chain()?.unsetLink().run();
      },
    },
  };
}
