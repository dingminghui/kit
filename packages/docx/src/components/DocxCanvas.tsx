import { useLayoutEffect, useRef } from "react";
import type { DocxLayout, DocxRenderOptions, DocxViewerProps } from "../types.js";
import { releaseDocxResources, renderDocx } from "../utils/render.js";

interface DocxCanvasProps {
  buffer: ArrayBuffer;
  options: DocxRenderOptions;
  layout?: DocxLayout;
  scale: number;
  renderOverlay?: DocxViewerProps["renderOverlay"];
  onMeasure: (layout: DocxLayout) => void;
  onError: (error: Error) => void;
}

export function DocxCanvas({
  buffer,
  options,
  layout,
  scale,
  renderOverlay,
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

  const width = (layout?.width ?? 0) * scale;
  const height = (layout?.height ?? 0) * scale;
  return (
    <div
      data-docx-pages=""
      style={{
        position: "relative",
        marginInline: "auto",
        overflow: "clip",
        width,
        height,
      }}
    >
      <div
        ref={host}
        data-docx-host=""
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "max-content",
          transformOrigin: "top left",
          transform: `scale(${scale})`,
        }}
      />
      {layout && renderOverlay && (
        <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 20 }}>
          {renderOverlay({ scale, width, height, numPages: layout.pages.length })}
        </div>
      )}
    </div>
  );
}
