import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PreviewSource } from "../../types.js";
import type { PptxPreviewProps } from "../types.js";
import { downloadBlob, resolveDownloadName } from "../utils/actions.js";
import { exportPptx } from "../utils/exportPptx.js";
import type { AssetRegistry } from "../utils/normalize.js";
import type { PptxEditorStore } from "./usePptxEditorStore.js";

export interface ExportOptions extends Pick<PptxPreviewProps, "fileName" | "onExport"> {
  source?: PreviewSource;
  editor: PptxEditorStore;
  assets: AssetRegistry;
}

export function usePptxExport(
  { source, fileName, onExport, editor, assets }: ExportOptions,
  finishText: () => void,
) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const running = useRef(false);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function start() {
    if (busy) return;
    finishText();
    setMessage("");
    setBusy(true);
  }

  // 等内联编辑提交后的渲染完成再取快照，导出期间仍允许修改文稿。
  useEffect(() => {
    if (!busy || running.current) return;
    running.current = true;
    async function save() {
      try {
        const result = await exportPptx(editor.presentation, assets);
        if (!mounted.current) return;
        const name = resolveDownloadName(source, fileName);
        const outputName = /\.pptx$/i.test(name) ? name : name + ".pptx";
        if (onExport) await onExport({ ...result, fileName: outputName });
        else downloadBlob(result.blob, outputName);
        editor.markSaved(editor.version);
        const [first] = result.warnings;
        if (first)
          setMessage(
            `已导出，共 ${result.warnings.length} 处提示。第 ${first.slideNumber} 页：${first.message}`,
          );
      } catch {
        setMessage("导出失败，请重试。当前修改仍保留在编辑器中。");
      } finally {
        running.current = false;
        setBusy(false);
      }
    }
    void save();
  }, [busy, editor, assets, source, fileName, onExport]);

  return { start, busy, message, dismiss: () => setMessage("") };
}
