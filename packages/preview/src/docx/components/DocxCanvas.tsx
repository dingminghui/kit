import { useLayoutEffect, useRef, type RefObject } from "react";
import type { DocxLayout, DocxRenderOptions } from "../types.js";
import { releaseDocxResources, renderDocx } from "../utils/render.js";

interface DocxCanvasProps {
  buffer: ArrayBuffer;
  options: DocxRenderOptions;
  viewport: RefObject<HTMLDivElement | null>;
  layout?: DocxLayout;
  scale: number;
  onMeasure: (layout: DocxLayout) => void;
  onError: (error: Error) => void;
}

export function DocxCanvas({
  buffer,
  options,
  viewport,
  layout,
  scale,
  onMeasure,
  onError,
}: DocxCanvasProps) {
  const host = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const root = element.shadowRoot ?? element.attachShadow({ mode: "open" });
    // 每次渲染使用独立容器，已取消的异步任务只能写入脱离文档的节点。
    const styles = document.createElement("div");
    const body = document.createElement("div");
    root.replaceChildren(styles, body);
    let cancelled = false;
    let observer: ResizeObserver | undefined;

    async function render() {
      const result = await renderDocx(buffer, body, styles, options);
      if (cancelled) {
        releaseDocxResources(body, styles);
        return;
      }
      function measure(width: number, height: number) {
        if (cancelled) return;
        onMeasure({ root, ...result, width, height });
      }
      measure(body.offsetWidth, body.offsetHeight);
      observer = new ResizeObserver(([entry]) =>
        measure(entry.contentRect.width, entry.contentRect.height),
      );
      observer.observe(body);
    }
    void render().catch((cause) => {
      if (!cancelled)
        onError(new Error("无法解析 Word 文档，请检查文件是否损坏或已加密", { cause }));
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      releaseDocxResources(body, styles);
      root.replaceChildren();
    };
  }, [buffer, options, onMeasure, onError]);

  return (
    <div
      tabIndex={0}
      aria-label="Word 正文"
      role="region"
      ref={viewport}
      className="@container relative min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain bg-muted/30 p-4 [overflow-anchor:none] focus-visible:outline-ring focus-visible:-outline-offset-2"
    >
      <div
        className="relative mx-auto overflow-clip [overflow-clip-margin:8px]"
        style={{ width: (layout?.width ?? 0) * scale, height: (layout?.height ?? 0) * scale }}
      >
        <div
          ref={host}
          className="absolute top-0 left-0 w-max origin-top-left"
          style={{ transform: `scale(${scale})` }}
        />
      </div>
    </div>
  );
}
