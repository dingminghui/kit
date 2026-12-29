import type { PointerEvent, RefObject } from "react";
import { useLayoutEffect, useRef } from "react";
import type { ImagePan } from "../types.js";
import { useLatest } from "./useLatest.js";

export function useImageGestures(
  root: RefObject<HTMLDivElement | null>,
  pan: ImagePan,
  move: (pan: ImagePan) => void,
  zoom: (step: number) => void,
  drag: boolean,
  wheel: boolean,
) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const onZoom = useLatest(zoom);
  useLayoutEffect(() => {
    const element = root.current;
    if (!wheel || !element) return;
    function handle(event: WheelEvent) {
      if (!event.deltaY) return;
      event.preventDefault();
      onZoom.current(-Math.sign(event.deltaY) * 0.1);
    }
    element.addEventListener("wheel", handle, { passive: false });
    return () => element.removeEventListener("wheel", handle);
  }, [wheel, root, onZoom]);
  return {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (!drag || event.button !== 0 || !event.isPrimary) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      start.current = { id: event.pointerId, x: event.clientX - pan.x, y: event.clientY - pan.y };
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      const point = start.current;
      if (drag && point?.id === event.pointerId)
        move({ x: event.clientX - point.x, y: event.clientY - point.y });
    },
    onLostPointerCapture() {
      start.current = null;
    },
  };
}
