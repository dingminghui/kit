import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { DocxLayout, DocxRenderOptions, DocxStatus, DocxViewerProps } from "../types.js";
import { getRenderOptions } from "../utils/render.js";
import { readDocxSource, validateDocx } from "../utils/source.js";
import { useDocxOutline } from "./useDocxOutline.js";
import { useLatest } from "./useLatest.js";

export function useDocxDocument(props: DocxViewerProps) {
  const { source, withCredentials } = props;
  const events = useLatest(props);
  const headers = JSON.stringify(props.httpHeaders ?? {});
  const settings = JSON.stringify(getRenderOptions(props));
  const options = useMemo<DocxRenderOptions>(() => JSON.parse(settings), [settings]);
  const [attempt, setAttempt] = useState(0);
  const [buffer, setBuffer] = useState<ArrayBuffer>();
  const [layout, setLayout] = useState<DocxLayout>();
  const [status, setStatus] = useState<DocxStatus>("idle");
  const outline = useDocxOutline(layout);
  const change = useCallback(
    (next: DocxStatus) => {
      setStatus(next);
      events.current.onStatusChange?.(next);
    },
    [events],
  );
  const fail = useCallback(
    (reason: unknown) => {
      change("error");
      events.current.onLoadError?.(reason instanceof Error ? reason : new Error("无法读取文档"));
    },
    [change, events],
  );

  useLayoutEffect(() => {
    setLayout(undefined);
    setBuffer(undefined);
    change(source ? "loading" : "idle");
    events.current.onLoadProgress?.(undefined);
    events.current.onOutlineChange?.([]);
    if (!source) return;
    const controller = new AbortController();
    const { signal } = controller;
    function progress(value: number) {
      if (!signal.aborted) events.current.onLoadProgress?.(value);
    }
    void readDocxSource(
      source,
      {
        signal,
        headers: JSON.parse(headers),
        credentials: withCredentials ? "include" : "same-origin",
      },
      progress,
    )
      .then((data) => {
        if (signal.aborted) return;
        validateDocx(data);
        progress(1);
        setBuffer(data);
      })
      .catch((reason) => {
        if (!signal.aborted) fail(reason);
      });
    return () => controller.abort();
  }, [source, attempt, headers, withCredentials, events, fail, change]);
  const previousOptions = useRef(options);
  useLayoutEffect(() => {
    const changed = options !== previousOptions.current;
    previousOptions.current = options;
    if (!buffer || !changed) return;
    setLayout(undefined);
    change("loading");
    events.current.onOutlineChange?.([]);
  }, [options, buffer, change, events]);

  const pages = layout?.pages;
  useEffect(() => {
    if (!pages) return;
    change("ready");
    events.current.onOutlineChange?.(outline);
    events.current.onLoadSuccess?.({ numPages: pages.length, outline });
  }, [pages, outline, events, change]);
  return {
    status,
    layout,
    buffer,
    options,
    setLayout,
    fail,
    reload: () => setAttempt((n) => n + 1),
  };
}
