import { useLayoutEffect, useRef, useState } from "react";
import type { ExcelPreviewProps, Workbook } from "../types.js";
import { parseCsv } from "../utils/parseCsv.js";
import { parseXlsx } from "../utils/parseXlsx.js";
import { detectFormat, readExcelSource } from "../utils/source.js";

type State =
  | { status: "idle" }
  | { status: "loading"; progress?: number }
  | { status: "ready"; book: Workbook; buffer: ArrayBuffer }
  | { status: "error"; error: Error };

export function useExcelWorkbook({
  source,
  httpHeaders,
  withCredentials,
  onLoadError,
  onLoadSuccess,
}: ExcelPreviewProps) {
  const [state, setState] = useState<State>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);
  const headers = JSON.stringify(httpHeaders ?? {});
  const callbacks = useRef({ onLoadError, onLoadSuccess });
  useLayoutEffect(() => {
    callbacks.current = { onLoadError, onLoadSuccess };
  }, [onLoadError, onLoadSuccess]);
  useLayoutEffect(() => {
    if (!source) {
      setState({ status: "idle" });
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    let current: Workbook | undefined;
    function progress(value?: number) {
      if (!signal.aborted) setState({ status: "loading", progress: value });
    }
    const input = source;
    async function load() {
      progress();
      let buffer: ArrayBuffer;
      try {
        buffer = await readExcelSource(
          input,
          {
            headers: JSON.parse(headers),
            credentials: withCredentials ? "include" : "same-origin",
            signal,
          },
          progress,
        );
        if (signal.aborted) return;
        progress(1);
        const book = detectFormat(buffer) === "csv" ? parseCsv(buffer) : await parseXlsx(buffer);
        if (signal.aborted) {
          book.revoke();
          return;
        }
        current = book;
      } catch (reason) {
        if (signal.aborted) return;
        const error = reason instanceof Error ? reason : new Error("无法读取表格");
        setState({ status: "error", error });
        callbacks.current.onLoadError?.(error);
        return;
      }
      setState({ status: "ready", book: current, buffer });
      callbacks.current.onLoadSuccess?.({ numSheets: current.sheets.length });
    }
    void load();
    return () => {
      controller.abort();
      current?.revoke();
    };
  }, [source, headers, withCredentials, attempt]);
  return { state, reload: () => setAttempt((n) => n + 1) };
}
