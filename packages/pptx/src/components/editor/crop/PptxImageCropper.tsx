import type { Image } from "pptxtojson";
import type { PointerEvent } from "react";
import { useEffect } from "react";
import type { ImageCropRect } from "../../../types.js";
import { imageSource } from "../../../utils/fill.js";
import { clamp } from "../../../utils/source.js";

interface ImageCropperProps {
  image: Image & { uid: string };
  scale: number;
  onPreview: (uid: string, rect: ImageCropRect) => void;
  onFinish: (commit: boolean) => void;
}

type Edge = "l" | "r" | "t" | "b";

const MIN_VISIBLE = 5;

export function PptxImageCropper({ image, scale, onPreview, onFinish }: ImageCropperProps) {
  const src = imageSource(image.blob, image.base64);
  const rect: ImageCropRect = {
    l: image.rect?.l ?? 0,
    t: image.rect?.t ?? 0,
    r: image.rect?.r ?? 0,
    b: image.rect?.b ?? 0,
  };

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Enter") {
        event.preventDefault();
        onFinish(true);
      } else if (event.key === "Escape") {
        event.preventDefault();
        onFinish(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onFinish]);

  if (!src) return null;

  const visibleW = Math.max(MIN_VISIBLE, 100 - rect.l - rect.r);
  const visibleH = Math.max(MIN_VISIBLE, 100 - rect.t - rect.b);

  function startEdgeDrag(event: PointerEvent<HTMLDivElement>, edge: Edge) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startY = event.clientY;
    const initial = { ...rect };
    const boxW = Math.max(1, image.width * scale);
    const boxH = Math.max(1, image.height * scale);

    function onMove(moveEvent: globalThis.PointerEvent) {
      const dxPct = ((moveEvent.clientX - startX) / boxW) * 100;
      const dyPct = ((moveEvent.clientY - startY) / boxH) * 100;
      const next = { ...initial };
      if (edge === "l") next.l = clamp(initial.l + dxPct, 0, 100 - initial.r - MIN_VISIBLE);
      if (edge === "r") next.r = clamp(initial.r - dxPct, 0, 100 - initial.l - MIN_VISIBLE);
      if (edge === "t") next.t = clamp(initial.t + dyPct, 0, 100 - initial.b - MIN_VISIBLE);
      if (edge === "b") next.b = clamp(initial.b - dyPct, 0, 100 - initial.t - MIN_VISIBLE);
      onPreview(image.uid, next);
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  return (
    <div
      data-pptx-image-cropper={image.uid}
      style={{
        position: "absolute",
        left: image.left * scale,
        top: image.top * scale,
        width: image.width * scale,
        height: image.height * scale,
        transform: `rotate(${image.rotate ?? 0}deg)`,
        zIndex: 18,
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => {
        event.stopPropagation();
        onFinish(true);
      }}
    >
      <img
        alt=""
        aria-hidden="true"
        draggable={false}
        src={src}
        style={{
          position: "absolute",
          pointerEvents: "none",
          maxWidth: "none",
          opacity: 0.35,
          left: `${(-100 * rect.l) / visibleW}%`,
          top: `${(-100 * rect.t) / visibleH}%`,
          width: `${10000 / visibleW}%`,
          height: `${10000 / visibleH}%`,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          border: "2px solid #2563eb",
          boxSizing: "border-box",
          pointerEvents: "none",
        }}
      />
      <div
        role="slider"
        aria-label="左侧裁切手柄"
        aria-valuenow={Math.round(rect.l)}
        style={{
          position: "absolute",
          left: -4,
          top: "25%",
          width: 8,
          height: "50%",
          backgroundColor: "#2563eb",
          borderRadius: 4,
          cursor: "ew-resize",
        }}
        onPointerDown={(event) => startEdgeDrag(event, "l")}
      />
      <div
        role="slider"
        aria-label="右侧裁切手柄"
        aria-valuenow={Math.round(rect.r)}
        style={{
          position: "absolute",
          right: -4,
          top: "25%",
          width: 8,
          height: "50%",
          backgroundColor: "#2563eb",
          borderRadius: 4,
          cursor: "ew-resize",
        }}
        onPointerDown={(event) => startEdgeDrag(event, "r")}
      />
      <div
        role="slider"
        aria-label="顶部裁切手柄"
        aria-valuenow={Math.round(rect.t)}
        style={{
          position: "absolute",
          top: -4,
          left: "25%",
          height: 8,
          width: "50%",
          backgroundColor: "#2563eb",
          borderRadius: 4,
          cursor: "ns-resize",
        }}
        onPointerDown={(event) => startEdgeDrag(event, "t")}
      />
      <div
        role="slider"
        aria-label="底部裁切手柄"
        aria-valuenow={Math.round(rect.b)}
        style={{
          position: "absolute",
          bottom: -4,
          left: "25%",
          height: 8,
          width: "50%",
          backgroundColor: "#2563eb",
          borderRadius: 4,
          cursor: "ns-resize",
        }}
        onPointerDown={(event) => startEdgeDrag(event, "b")}
      />
    </div>
  );
}
