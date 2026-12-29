import { useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { useImage } from "../hooks/useImage.js";
import { useImageGestures } from "../hooks/useImageGestures.js";
import { useLatest } from "../hooks/useLatest.js";
import type { ImageFitMode, ImagePan, ImageRotation, ImageViewerProps } from "../types.js";
import { downloadImage } from "../utils/source.js";

export function ImageViewer(props: ImageViewerProps) {
  const {
    source,
    className,
    style,
    alt = "",
    minScale = 0.01,
    maxScale = 10,
    draggable = true,
    wheelZoom = false,
    flipH = false,
    flipV = false,
  } = props;
  const root = useRef<HTMLDivElement>(null);
  const { image, status, reload } = useImage(props);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [offset, setOffset] = useState<ImagePan>({ x: 0, y: 0 });
  const [angle, setAngle] = useState<ImageRotation>(0);
  const [zoom, setZoom] = useState<number>();
  const pan = props.pan ?? offset;
  const rotation = props.rotation ?? angle;
  const custom = props.scale ?? zoom;
  const fitMode: ImageFitMode = props.fitMode ?? (custom === undefined ? "contain" : "custom");
  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const observer = new ResizeObserver(([{ contentRect }]) => setSize(contentRect));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    setOffset({ x: 0, y: 0 });
    setAngle(0);
    setZoom(undefined);
  }, [source]);

  const clamp = (value: number) => Math.min(maxScale, Math.max(minScale, value));
  let scale = clamp(1);
  if (fitMode === "custom") scale = clamp(custom ?? 1);
  if (image && fitMode === "contain" && size.width && size.height) {
    const { naturalWidth: w, naturalHeight: h } = image;
    const [width, height] = rotation % 180 ? [h, w] : [w, h];
    scale = clamp(Math.min(size.width / width, size.height / height));
  }
  function move(value: ImagePan) {
    if (props.pan === undefined) setOffset(value);
    props.onPanChange?.(value);
  }
  function turn(value: ImageRotation) {
    if (props.rotation === undefined) setAngle(value);
    props.onRotationChange?.(value);
  }
  function changeZoom(step: number) {
    const value = clamp(scale + step);
    if (props.scale === undefined) setZoom(value);
    props.onFitModeChange?.("custom");
    props.onScaleChange?.(value);
  }
  const scaleX = flipH ? -scale : scale;
  const scaleY = flipV ? -scale : scale;
  const gestures = useImageGestures(
    root,
    pan,
    move,
    changeZoom,
    !!image && draggable,
    !!image && wheelZoom,
  );
  const handle = useLatest({
    reload,
    zoomIn: (step = 0.25) => changeZoom(step),
    zoomOut: (step = 0.25) => changeZoom(-step),
    rotate: (delta = 90) =>
      turn(((((rotation + Math.round(delta / 90) * 90) % 360) + 360) % 360) as ImageRotation),
    resetView() {
      move({ x: 0, y: 0 });
      turn(0);
      setZoom(undefined);
      props.onFitModeChange?.("contain");
      props.onScaleChange?.(clamp(1));
      props.onFlipChange?.(false, false);
    },
    async download(name?: string) {
      if (source && image) await downloadImage(source, image.url, name ?? props.fileName);
    },
  });
  useImperativeHandle(
    props.viewerRef,
    () => ({
      reload: () => handle.current.reload(),
      zoomIn: (step?: number) => handle.current.zoomIn(step),
      zoomOut: (step?: number) => handle.current.zoomOut(step),
      rotate: (delta?: number) => handle.current.rotate(delta),
      resetView: () => handle.current.resetView(),
      download: (name?: string) => handle.current.download(name),
    }),
    [handle],
  );
  return (
    <div
      ref={root}
      data-viewer="image"
      data-status={status}
      data-fit-mode={fitMode}
      data-scale={scale}
      data-rotation={rotation}
      className={className}
      style={{
        position: "relative",
        overflow: "hidden",
        width: "100%",
        height: "100%",
        touchAction: draggable ? "none" : undefined,
        ...style,
      }}
      {...gestures}
    >
      {image && (
        <img
          src={image.url}
          alt={alt}
          draggable={false}
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            maxWidth: "none",
            maxHeight: "none",
            width: image.naturalWidth,
            height: image.naturalHeight,
            transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) rotate(${rotation}deg) scale(${scaleX}, ${scaleY})`,
          }}
        />
      )}
    </div>
  );
}
