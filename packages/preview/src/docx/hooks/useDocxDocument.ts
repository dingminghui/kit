import { useLayoutEffect, useState } from "react";
import type { PreviewSource } from "../../types.js";
import { readDocxSource, validateDocx } from "../utils/source.js";

export function useDocxDocument(
  source: PreviewSource,
  httpHeaders: Record<string, string> | undefined,
  withCredentials: boolean,
  onError: (error: Error) => void,
) {
  const [headers] = useState(httpHeaders);
  const [buffer, setBuffer] = useState<ArrayBuffer>();
  const [progress, setProgress] = useState<number>();

  useLayoutEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const data = await readDocxSource(
          source,
          {
            signal,
            headers,
            credentials: withCredentials ? "include" : "same-origin",
          },
          setProgress,
        );
        if (signal.aborted) return;
        validateDocx(data);
        setBuffer(data);
      } catch (error) {
        if (signal.aborted) return;
        if (error instanceof TypeError && typeof source === "string") {
          onError(new Error("无法获取文档，请检查网络连接和访问权限", { cause: error }));
          return;
        }
        onError(error instanceof Error ? error : new Error("无法读取文档"));
      }
    }
    void load();
    return () => controller.abort();
  }, [source, headers, withCredentials, onError]);

  return { buffer, progress };
}
