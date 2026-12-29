import type { Image, Shape, Slide, Text } from "pptxtojson";
import type { LocalImage, PptxSize, ShapeKind } from "../types.js";

export function blankSlide(): Slide {
  return {
    elements: [],
    layoutElements: [],
    note: "",
    fill: { type: "color", value: "transparent" },
  };
}

export function dropIndex(from: number, boundary: number) {
  return boundary > from ? boundary - 1 : boundary;
}

function centered(size: PptxSize, width: number, height: number) {
  return {
    left: (size.width - width) / 2,
    top: (size.height - height) / 2,
    width,
    height,
    id: globalThis.crypto.getRandomValues(new Uint32Array(4)).join("-"),
    order: 0,
    rotate: 0,
    isFlipH: false,
    isFlipV: false,
    borderColor: "transparent",
    borderWidth: 0,
    borderType: "solid" as const,
    borderStrokeDasharray: "",
  };
}

export function createTextBox(size: PptxSize): Text {
  return {
    ...centered(size, Math.min(280, size.width * 0.8), Math.min(64, size.height)),
    type: "text",
    isVertical: false,
    content: '<p><span style="font-size: 24px">双击编辑文本</span></p>',
    name: "文本框",
    wrap: true,
    vAlign: "mid",
    fill: { type: "color", value: "transparent" },
  };
}

export function createShape(size: PptxSize, kind: ShapeKind, color: string): Shape {
  return {
    ...centered(size, Math.min(180, size.width / 2), Math.min(110, size.height / 2)),
    type: "shape",
    shapType: kind,
    content: "",
    name: "形状",
    wrap: true,
    vAlign: "mid",
    fill: { type: "color", value: color },
  };
}

export function createImage(size: PptxSize, image: LocalImage): Image {
  const scale = Math.min(1, (size.width * 0.7) / image.width, (size.height * 0.7) / image.height);
  return {
    ...centered(size, image.width * scale, image.height * scale),
    type: "image",
    blob: image.url,
    geom: "rect",
    ref: "",
    base64: "",
  };
}

export function imageSize(url: string): Promise<PptxSize> {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => {
      const { naturalWidth: width, naturalHeight: height } = image;
      if (width && height) resolve({ width, height });
      else reject(new Error("图片尺寸无效"));
    };
    image.onerror = () => reject(new Error("无法读取图片"));
    image.src = url;
  });
}
