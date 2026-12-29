import type { Editor } from "@tiptap/react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { EditorCommand } from "../types.js";
import { formattedContent } from "../utils/richText.js";

export function usePptxTextSession(slideId: string, commit: (command: EditorCommand) => void) {
  const [editingElementId, edit] = useState<string | null>(null);
  const [activeEditor, setEditor] = useState<Editor | null>(null);
  const save = useRef<(() => void) | null>(null);

  const finishText = useCallback(() => {
    save.current?.();
    save.current = null;
    setEditor(null);
    edit(null);
  }, []);

  const attach = useCallback(
    (editor: Editor, uid: string) => {
      const initial = editor.state.doc;
      setEditor(editor);
      save.current = () => {
        if (editor.isDestroyed || initial.eq(editor.state.doc)) return;
        commit({
          type: "UPDATE_ELEMENT_PROPS",
          slideId,
          uid,
          props: { content: formattedContent(editor) },
        });
      };
      return finishText;
    },
    [commit, slideId, finishText],
  );

  useLayoutEffect(() => {
    if (!editingElementId) return;
    const owner = activeEditor?.view.dom.closest("[data-pptx-viewer]");
    function outside(event: Event) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (
        owner?.contains(target) &&
        target.closest("[data-pptx-inline],[data-pptx-properties],[data-pptx-toolbar]")
      )
        return;
      finishText();
    }
    if (!owner) return;
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
    };
  }, [activeEditor, editingElementId, finishText]);

  return { editingElementId, edit, activeEditor, attach, finishText };
}
