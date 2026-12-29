import { useLayoutEffect, useRef, useState } from "react";
import type { PreviewSource } from "../../types.js";
import type { PptxPresentation, PptxPreviewProps } from "../types.js";
import { AssetRegistry } from "../utils/normalize.js";
import { parsePptx, releasePptxResources } from "../utils/parse.js";
import { readPptxSource } from "../utils/source.js";

interface DocumentState {
  assets?: AssetRegistry;
  buffer?: ArrayBuffer;
  presentation?: PptxPresentation;
  error?: Error;
  progress?: number;
}

export function usePptxDocument({
  source,
  httpHeaders,
  withCredentials = false,
  onLoadSuccess,
  onLoadError,
}: PptxPreviewProps & { source: PreviewSource }) {
  const [state, setState] = useState<DocumentState>({});
  const [headers] = useState(httpHeaders);
  const callbacks = useRef({ onLoadSuccess, onLoadError });
  useLayoutEffect(() => {
    callbacks.current = { onLoadSuccess, onLoadError };
  }, [onLoadSuccess, onLoadError]);

  useLayoutEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let assets: AssetRegistry | undefined;
    async function load() {
      let presentation: PptxPresentation;
      let buffer: ArrayBuffer;
      try {
        buffer = await readPptxSource(
          source,
          {
            signal,
            headers,
            credentials: withCredentials ? "include" : "same-origin",
          },
          (progress) => {
            if (!signal.aborted) setState({ progress });
          },
        );
        if (signal.aborted) return;
        presentation = await parsePptx(buffer);
        // 解析器不支持取消，切换文稿后才返回的资源也需要释放。
        if (signal.aborted) {
          releasePptxResources(presentation);
          return;
        }
        assets = new AssetRegistry(presentation);
        if (!presentation.slides.length) throw new Error("演示文稿中没有可预览的幻灯片");
      } catch (reason) {
        if (signal.aborted) return;
        const error = reason instanceof Error ? reason : new Error("无法读取演示文稿");
        setState({ error });
        callbacks.current.onLoadError?.(error);
        return;
      }
      setState({ assets, presentation, buffer, progress: 1 });
      callbacks.current.onLoadSuccess?.({ numSlides: presentation.slides.length });
    }
    void load();
    return () => {
      controller.abort();
      assets?.dispose();
    };
  }, [source, headers, withCredentials]);
  return state;
}
