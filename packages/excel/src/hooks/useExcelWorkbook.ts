import { useEffect, useLayoutEffect, useState } from "react";
import type { ExcelViewerProps, Workbook } from "../types.js";
import { parseCsv } from "../utils/parseCsv.js";
import { parseXlsx } from "../utils/parseXlsx.js";
import { detectFormat, readExcelSource } from "../utils/source.js";
import { useLatest } from "./useLatest.js";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; book: Workbook; buffer: ArrayBuffer }
  | { status: "error"; error: Error };

export function useExcelWorkbook({
  source,
  httpHeaders,
  withCredentials,
  onLoadProgress,
  onStatusChange,
  onLoadError,
  onLoadSuccess,
}: ExcelViewerProps) {
  const [state, setState] = useState<State>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);
  const headers = JSON.stringify(httpHeaders ?? {});
  const callbacks = useLatest({ onLoadProgress, onStatusChange, onLoadError, onLoadSuccess });
  useLayoutEffect(() => {
    callbacks.current.onStatusChange?.(source ? "loading" : "idle");
    callbacks.current.onLoadProgress?.(undefined);
    if (!source) {
      setState({ status: "idle" });
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    let current: Workbook | undefined;
    function progress(value?: number) {
      if (!signal.aborted) callbacks.current.onLoadProgress?.(value);
    }
    const input = source;
    async function load() {
      setState({ status: "loading" });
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
        callbacks.current.onStatusChange?.("error");
        callbacks.current.onLoadError?.(error);
        return;
      }
      setState({ status: "ready", book: current, buffer });
    }
    void load();
    return () => {
      controller.abort();
      current?.revoke();
    };
  }, [source, headers, withCredentials, attempt, callbacks]);
  useEffect(() => {
    if (state.status !== "ready") return;
    const { book } = state;
    callbacks.current.onStatusChange?.("ready");
    callbacks.current.onLoadSuccess?.({
      format: book.format,
      sheets: book.sheets.map(({ name, rows, columns, frozenRows, frozenColumns }, index) => ({
        index,
        name,
        rowCount: rows.length,
        columnCount: columns.length,
        frozenRows,
        frozenColumns,
      })),
    });
  }, [state, callbacks]);
  return { state, reload: () => setAttempt((n) => n + 1) };
}
