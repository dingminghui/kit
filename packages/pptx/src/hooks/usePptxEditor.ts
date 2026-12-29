import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createEditorRuntime } from "../editor/runtime.js";
import type { PptxEditorController, UsePptxEditorOptions } from "../types.js";

export function usePptxEditor(options: UsePptxEditorOptions = {}): PptxEditorController {
  const [runtime] = useState(() => createEditorRuntime(options));
  const state = useSyncExternalStore(runtime.subscribe, runtime.read, runtime.read);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    runtime.configure(options);
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // StrictMode 会立即重新挂载，延后一轮再释放仍在使用的对象地址。
      queueMicrotask(() => {
        if (!mounted.current) runtime.dispose();
      });
    };
  }, [runtime]);
  const selector = options.keepTextEditSelector ?? "[data-pptx-inline],[data-pptx-keep-text-edit]";
  useLayoutEffect(() => {
    if (!state.editingElementId) return;
    function outside(event: Event) {
      if (
        event.target instanceof Element &&
        (event.target.closest("[data-pptx-inline]") || (selector && event.target.closest(selector)))
      )
        return;
      runtime.commands.finishTextEdit();
    }
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
    };
  }, [runtime, selector, state.editingElementId]);
  return { ...state, ...runtime.commands };
}
