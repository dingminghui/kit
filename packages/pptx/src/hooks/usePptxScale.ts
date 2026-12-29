import { useLayoutEffect, useRef, useState } from "react";
import type { PptxSize, PptxViewportProps } from "../types.js";
import { getSlideScale } from "../utils/source.js";
import { useLatest } from "./useLatest.js";

export function usePptxScale(size: PptxSize, props: PptxViewportProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState({ width: 0, height: 0 });
  const {
    scale: zoom,
    fitMode = zoom === undefined ? "auto" : "custom",
    minScale = 0.1,
    maxScale = 5,
  } = props;
  const scale = getSlideScale(size, available, fitMode, zoom ?? 1, minScale, maxScale);
  const onChange = useLatest(props.onScaleChange);
  useLayoutEffect(() => {
    const node = viewport.current;
    if (!node) return;
    function resize() {
      if (!node) return;
      setAvailable({ width: node.clientWidth, height: node.clientHeight });
    }
    resize();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    onChange.current?.(scale);
  }, [scale, onChange]);
  return { viewport, scale };
}
