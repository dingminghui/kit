import type { PointerEvent as ReactPointerEvent, RefObject } from "react";
import { useEffect, useRef, useState } from "react";
import { clamp } from "../utils/source.js";

interface CanvasZoomOptions {
  scale: number;
  minScale?: number;
  maxScale?: number;
  enableZoom: boolean;
  enablePan: boolean;
  disabled: boolean;
  onScaleChange?: (scale: number) => void;
}

export function usePptxCanvasZoom(
  viewport: RefObject<HTMLDivElement | null>,
  options: CanvasZoomOptions,
) {
  const {
    scale,
    minScale = 0.25,
    maxScale = 4,
    enableZoom,
    enablePan,
    disabled,
    onScaleChange,
  } = options;
  const [spaceDown, setSpaceDown] = useState(false);
  const [draggingPan, setDraggingPan] = useState(false);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;

  useEffect(() => {
    const node = viewport.current;
    if (!node || !enableZoom || !onScaleChange) return;
    function onWheel(event: WheelEvent) {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
      const next = Number(clamp(scaleRef.current * factor, minScale, maxScale).toFixed(3));
      if (Math.abs(next - scaleRef.current) >= 0.005) {
        onScaleChange?.(next);
      }
    }
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [viewport, enableZoom, minScale, maxScale, onScaleChange]);

  useEffect(() => {
    if (!enablePan) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.code !== "Space" || disabled) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      setSpaceDown(true);
    }
    function onKeyUp(event: KeyboardEvent) {
      if (event.code === "Space") setSpaceDown(false);
    }
    function onBlur() {
      setSpaceDown(false);
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [enablePan, disabled]);

  function onPointerDownCapture(event: ReactPointerEvent<HTMLDivElement>) {
    if (!enablePan || disabled) return false;
    const isMiddleButton = event.button === 1;
    const isSpacePan = spaceDown && event.button === 0;
    if (!isMiddleButton && !isSpacePan) return false;
    const node = viewport.current;
    if (!node) return false;
    event.preventDefault();
    event.stopPropagation();
    setDraggingPan(true);
    const startX = event.clientX;
    const startY = event.clientY;
    const startLeft = node.scrollLeft;
    const startTop = node.scrollTop;

    function onMove(moveEvent: globalThis.PointerEvent) {
      node!.scrollLeft = startLeft - (moveEvent.clientX - startX);
      node!.scrollTop = startTop - (moveEvent.clientY - startY);
    }
    function onUp() {
      setDraggingPan(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return true;
  }

  let cursor: string | undefined;
  if (draggingPan) cursor = "grabbing";
  else if (spaceDown && enablePan && !disabled) cursor = "grab";

  return { cursor, onPointerDownCapture };
}
