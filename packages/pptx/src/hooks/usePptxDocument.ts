import { useCallback, useLayoutEffect, useState } from "react";
import type {
  PptxDocumentOptions,
  PptxPresentation,
  PptxSourceReport,
  PptxStatus,
} from "../types.js";
import { inspectPptxFeatures } from "../utils/inspect.js";
import { AssetRegistry } from "../utils/normalize.js";
import { parsePptx, releasePptxResources } from "../utils/parse.js";
import { readPptxSource } from "../utils/source.js";
import { useLatest } from "./useLatest.js";

export interface PptxDocumentState {
  assets?: AssetRegistry;
  buffer?: ArrayBuffer;
  sourceReport?: PptxSourceReport;
  presentation?: PptxPresentation;
  error?: Error;
  progress?: number;
  status: PptxStatus;
}

export function usePptxDocument(options: PptxDocumentOptions) {
  const { source, presentation: json, httpHeaders, withCredentials = false } = options;
  const [attempt, retry] = useState(0);
  const reload = useCallback(() => retry((n) => n + 1), []);
  const [state, setState] = useState<PptxDocumentState>(() =>
    json ? { presentation: json, status: "ready", progress: 1 } : { status: "idle" },
  );
  const callbacks = useLatest(options);
  const headers = JSON.stringify(httpHeaders);
  useLayoutEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let assets: AssetRegistry | undefined;
    function update(next: PptxDocumentState) {
      setState(next);
      callbacks.current.onStatusChange?.(next.status);
      if (next.progress !== undefined) callbacks.current.onLoadProgress?.(next.progress);
    }
    function success(
      presentation: PptxPresentation,
      buffer?: ArrayBuffer,
      sourceReport?: PptxSourceReport,
    ) {
      update({ status: "ready", presentation, buffer, sourceReport, assets, progress: 1 });
      callbacks.current.onLoadSuccess?.({ numSlides: presentation.slides.length, presentation });
    }
    async function load() {
      if (json) return success(json);
      if (source === undefined) return update({ status: "idle" });
      update({ status: "loading", progress: 0 });
      let presentation: PptxPresentation;
      let buffer: ArrayBuffer;
      let sourceReport: PptxSourceReport;
      try {
        buffer = await readPptxSource(
          source,
          {
            signal,
            headers: headers ? JSON.parse(headers) : undefined,
            credentials: withCredentials ? "include" : "same-origin",
          },
          (progress) => {
            if (signal.aborted) return;
            setState({ status: "loading", progress });
            callbacks.current.onLoadProgress?.(progress);
          },
        );
        if (signal.aborted) return;
        [presentation, sourceReport] = await Promise.all([
          parsePptx(buffer),
          inspectPptxFeatures(buffer),
        ]);
        if (signal.aborted) {
          releasePptxResources(presentation);
          return;
        }
        if (!presentation.slides.length) throw new Error("演示文稿中没有可预览的幻灯片");
        assets = new AssetRegistry(presentation);
      } catch (reason) {
        if (signal.aborted) return;
        const error = reason instanceof Error ? reason : new Error("无法读取演示文稿");
        update({ status: "error", error });
        callbacks.current.onLoadError?.(error);
        return;
      }
      success(presentation, buffer, sourceReport);
    }
    void load();
    return () => {
      controller.abort();
      assets?.dispose();
    };
  }, [source, json, headers, withCredentials, attempt, callbacks]);
  return { ...state, reload };
}
