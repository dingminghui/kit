import type { Geometry, ImageCropRect, ImageCropUpdate, Point, ResizeHandle } from "../types.js";
import { center, rotateVector } from "./geometry.js";
import { clamp } from "./source.js";

type CropImage = Geometry & {
  rect?: Partial<ImageCropRect>;
  isFlipH?: boolean;
  isFlipV?: boolean;
};

// 文件中的裁切比例以翻转前的原图为准，手柄和框的位置以翻转后的视觉方向为准。
export function visualCrop(image: CropImage, rect = image.rect): ImageCropRect {
  const { l = 0, r = 0, t = 0, b = 0 } = rect ?? {};
  return {
    l: image.isFlipH ? r : l,
    r: image.isFlipH ? l : r,
    t: image.isFlipV ? b : t,
    b: image.isFlipV ? t : b,
  };
}

function cropOffset(rect: ImageCropRect, width: number, height: number, rotate = 0) {
  // 可视框中心相对原图中心的偏移是两侧裁去长度之差的一半。
  return rotateVector(
    { x: ((rect.l - rect.r) * width) / 200, y: ((rect.t - rect.b) * height) / 200 },
    rotate,
  );
}

export function getFullImageFrame(image: CropImage) {
  const rect = visualCrop(image);
  const visibleW = Math.max(1e-6, 100 - rect.l - rect.r);
  const visibleH = Math.max(1e-6, 100 - rect.t - rect.b);
  const width = (image.width * 100) / visibleW;
  const height = (image.height * 100) / visibleH;
  const offset = cropOffset(rect, width, height, image.rotate);
  const mid = center(image);
  return {
    left: mid.x - offset.x - width / 2,
    top: mid.y - offset.y - height / 2,
    width,
    height,
    visibleW,
    visibleH,
  };
}

function cropDelta(image: CropImage, deltaWorld: Point, frame: Geometry) {
  const local = rotateVector(deltaWorld, -(image.rotate ?? 0));
  return {
    x: frame.width ? (local.x * 100) / frame.width : 0,
    y: frame.height ? (local.y * 100) / frame.height : 0,
  };
}

export function resizeImageCrop(
  initial: CropImage,
  handle: ResizeHandle,
  deltaWorld: Point,
  minVisiblePct = 5,
): ImageCropUpdate {
  const frame = getFullImageFrame(initial);
  const { x, y } = cropDelta(initial, deltaWorld, frame);
  const max = 100 - clamp(minVisiblePct, 0, 100);
  const rect = visualCrop(initial);
  rect.l = clamp(rect.l, 0, max);
  rect.r = clamp(rect.r, 0, max - rect.l);
  rect.t = clamp(rect.t, 0, max);
  rect.b = clamp(rect.b, 0, max - rect.t);
  if (handle.includes("w")) rect.l = clamp(rect.l + x, 0, max - rect.r);
  if (handle.includes("e")) rect.r = clamp(rect.r - x, 0, max - rect.l);
  if (handle.includes("n")) rect.t = clamp(rect.t + y, 0, max - rect.b);
  if (handle.includes("s")) rect.b = clamp(rect.b - y, 0, max - rect.t);

  const width = (frame.width * (100 - rect.l - rect.r)) / 100;
  const height = (frame.height * (100 - rect.t - rect.b)) / 100;
  const offset = cropOffset(rect, frame.width, frame.height, initial.rotate);
  const mid = center(frame);
  return {
    left: mid.x + offset.x - width / 2,
    top: mid.y + offset.y - height / 2,
    width,
    height,
    rect: visualCrop(initial, rect),
  };
}

export function panImageInCrop(initial: CropImage, deltaWorld: Point): ImageCropUpdate {
  const frame = getFullImageFrame(initial);
  const { x, y } = cropDelta(initial, deltaWorld, frame);
  const rect = visualCrop(initial);
  const cropW = 100 - frame.visibleW;
  const cropH = 100 - frame.visibleH;
  const l = clamp(rect.l - x, 0, cropW);
  const t = clamp(rect.t - y, 0, cropH);
  const { left, top, width, height } = initial;
  return {
    left,
    top,
    width,
    height,
    rect: visualCrop(initial, { l, t, r: cropW - l, b: cropH - t }),
  };
}
