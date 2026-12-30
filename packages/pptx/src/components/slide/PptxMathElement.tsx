import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PptxElement } from "../../types.js";
import { imageSource } from "../../utils/fill.js";
import { extractMathStyle, loadKatex, renderMathToHtml } from "../../utils/math.js";

type MathElement = Extract<PptxElement, { type: "math" }>;
type Katex = Awaited<ReturnType<typeof loadKatex>>;

function useMathHtml(latex: string) {
  const [engine, setEngine] = useState<Katex>();
  const enabled = !!latex.trim();
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    loadKatex()
      .then((katex) => {
        if (active) setEngine(katex);
      })
      .catch(() => {
        // 引擎或字体样式加载失败时保留预览。
      });
    return () => {
      active = false;
    };
  }, [enabled]);
  return useMemo(() => {
    if (enabled && engine) return renderMathToHtml(engine, latex);
    return null;
  }, [enabled, engine, latex]);
}

function MathPreview({ element, text }: { element: MathElement; text: string }) {
  const [failed, setFailed] = useState<string[]>([]);
  const src = imageSource(
    failed.includes(element.picBlob) ? undefined : element.picBlob,
    failed.includes(element.picBase64) ? undefined : element.picBase64,
  );
  if (!src) return <span style={{ overflowWrap: "anywhere" }}>{text}</span>;
  return (
    <img
      style={{ width: "100%", height: "100%", objectFit: "contain" }}
      src={src}
      alt={text || "公式"}
      onError={() => setFailed((previous) => [...previous, src])}
    />
  );
}

interface MathHtmlProps {
  html: string;
  width: number;
  height: number;
  align: string;
}

function MathHtml({ html, width, height, align }: MathHtmlProps) {
  const ref = useRef<HTMLDivElement>(null);
  const markup = useMemo(() => ({ __html: html }), [html]);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    // 幻灯片按 1pt 对应 1 个逻辑像素排版，取消 KaTeX 的默认字号放大和段间距。
    const display = node.querySelector<HTMLElement>(".katex-display");
    const formula = node.querySelector<HTMLElement>(".katex");
    if (display) display.style.margin = "0";
    if (formula) formula.style.fontSize = "inherit";

    const fit = (w: number, h: number) => {
      if (!w || !h) return;
      const scale = Math.min(1, width / w, height / h);
      node.style.transform = `scale(${scale})`;
    };
    fit(node.offsetWidth, node.offsetHeight);
    if (typeof ResizeObserver === "undefined") return;
    // 数学字体加载后内容宽度可能改变，测量时排除幻灯片自身的缩放。
    const observer = new ResizeObserver(([entry]) =>
      fit(entry.contentRect.width, entry.contentRect.height),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [html, width, height]);

  return (
    <div
      ref={ref}
      style={{ flexShrink: 0, width: "max-content", transformOrigin: align }}
      dangerouslySetInnerHTML={markup}
    />
  );
}

export function PptxMathElement({ element }: { element: MathElement }) {
  const { latex, rawOoxml, width, height } = element;
  const text = element.text || latex;
  const style = useMemo(() => extractMathStyle(rawOoxml), [rawOoxml]);
  const html = useMathHtml(latex);
  return (
    <div
      data-pptx-text={text}
      role="img"
      aria-label={text || "公式"}
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        alignItems: "center",
        justifyContent: style.textAlign,
        ...style,
      }}
    >
      {html ? (
        <MathHtml html={html} width={width} height={height} align={style.textAlign} />
      ) : (
        <MathPreview element={element} text={text} />
      )}
    </div>
  );
}
