import type { Image } from "pptxtojson";
import type { KeyboardEvent, PointerEvent } from "react";
import { useEffect, useRef } from "react";
import type { ImageCropUpdate, Point, ResizeHandle } from "../../../types.js";
import { imageSource } from "../../../utils/fill.js";
import { rotateVector, toLogicalDelta } from "../../../utils/geometry.js";
import {
  getFullImageFrame,
  panImageInCrop,
  resizeImageCrop,
  visualCrop,
} from "../../../utils/imageCrop.js";

interface ImageCropperProps {
  image: Image & { uid: string; isFlipH?: boolean; isFlipV?: boolean };
  scale: number;
  onPreview: (uid: string, update: ImageCropUpdate) => void;
  onFinish: (commit: boolean) => void;
}

const handles: [ResizeHandle, string, number, number, number][] = [
  ["n", "顶部", 50, 0, 0],
  ["e", "右侧", 100, 50, 90],
  ["s", "底部", 50, 100, 180],
  ["w", "左侧", 0, 50, 270],
  ["nw", "左上", 0, 0, 0],
  ["ne", "右上", 100, 0, 90],
  ["se", "右下", 100, 100, 180],
  ["sw", "左下", 0, 100, 270],
];

const arrows: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

export function PptxImageCropper({ image, scale, onPreview, onFinish }: ImageCropperProps) {
  const src = imageSource(image.blob, image.base64);
  const drag = useRef<{
    id: number;
    start: Point;
    initial: ImageCropperProps["image"];
    handle?: ResizeHandle;
  } | null>(null);

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.isComposing || (event.key !== "Enter" && event.key !== "Escape")) return;
      event.preventDefault();
      event.stopPropagation();
      onFinish(event.key === "Enter");
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onFinish]);

  if (!src) return null;
  const frame = getFullImageFrame(image);
  const { l, t, r, b } = visualCrop(image);
  const flip = `scale(${image.isFlipH ? -1 : 1}, ${image.isFlipV ? -1 : 1})`;
  const marker = Math.min(24, Math.max(8, (Math.min(image.width, image.height) * scale) / 3));

  function start(event: PointerEvent<HTMLElement>, handle?: ResizeHandle) {
    event.stopPropagation();
    if (event.button !== 0 || drag.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      id: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      initial: image,
      handle,
    };
  }

  function move(event: PointerEvent) {
    const active = drag.current;
    if (!active || active.id !== event.pointerId) return;
    const delta = toLogicalDelta(
      { x: event.clientX - active.start.x, y: event.clientY - active.start.y },
      scale,
    );
    const next = active.handle
      ? resizeImageCrop(active.initial, active.handle, delta)
      : panImageInCrop(active.initial, delta);
    onPreview(image.uid, next);
  }

  function nudge(event: KeyboardEvent, handle?: ResizeHandle) {
    const direction = arrows[event.key];
    if (!direction) return;
    event.preventDefault();
    event.stopPropagation();
    const delta = rotateVector(direction, image.rotate ?? 0);
    onPreview(
      image.uid,
      handle ? resizeImageCrop(image, handle, delta) : panImageInCrop(image, delta),
    );
  }

  return (
    <div
      data-pptx-image-cropper={image.uid}
      style={{
        position: "absolute",
        left: frame.left * scale,
        top: frame.top * scale,
        width: frame.width * scale,
        height: frame.height * scale,
        transform: `rotate(${image.rotate ?? 0}deg)`,
        pointerEvents: "none",
        zIndex: 18,
      }}
      onPointerMove={move}
      onLostPointerCapture={(event) => {
        if (event.pointerId === drag.current?.id) drag.current = null;
      }}
      onDoubleClick={(event) => {
        event.stopPropagation();
        onFinish(true);
      }}
    >
      <img
        alt=""
        draggable={false}
        src={src}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          maxWidth: "none",
          opacity: 0.35,
          transform: flip,
        }}
      />
      <div style={{ position: "absolute", inset: 0, clipPath: `inset(${t}% ${r}% ${b}% ${l}%)` }}>
        <img
          alt=""
          draggable={false}
          src={src}
          style={{ width: "100%", height: "100%", maxWidth: "none", transform: flip }}
        />
      </div>
      <div
        role="group"
        aria-label="裁切区域"
        style={{
          position: "absolute",
          left: `${l}%`,
          top: `${t}%`,
          width: `${frame.visibleW}%`,
          height: `${frame.visibleH}%`,
          boxShadow: "inset 0 0 0 1px white, 0 0 0 1px black",
          pointerEvents: "auto",
          touchAction: "none",
        }}
      >
        <button
          type="button"
          aria-label="拖动或使用方向键平移图片"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            border: 0,
            padding: 0,
            background: "transparent",
            cursor: "move",
            touchAction: "none",
          }}
          onPointerDown={(event) => start(event)}
          onKeyDown={(event) => nudge(event)}
        />
        {handles.map(([handle, label, x, y, angle]) => (
          <button
            type="button"
            key={handle}
            aria-label={label + "裁切手柄"}
            data-crop-handle={handle}
            style={{
              position: "absolute",
              left: `${x}%`,
              top: `${y}%`,
              transform: "translate(-50%, -50%)",
              width: marker,
              height: marker,
              border: 0,
              padding: 0,
              background: "transparent",
              cursor: handle + "-resize",
              touchAction: "none",
            }}
            onPointerDown={(event) => start(event, handle)}
            onKeyDown={(event) => nudge(event, handle)}
          >
            <svg
              aria-hidden="true"
              viewBox="-12 -12 24 24"
              style={{ display: "block", overflow: "visible", transform: `rotate(${angle}deg)` }}
            >
              <path
                d={handle.length === 1 ? "M-10 0H10" : "M0 11V0H11"}
                fill="none"
                stroke="black"
                strokeWidth="4"
                style={{ filter: "drop-shadow(0 0 1px white)" }}
              />
            </svg>
          </button>
        ))}
      </div>
    </div>
  );
}
