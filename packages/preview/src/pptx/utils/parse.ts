import type { Element, Fill } from "pptxtojson";
// 包的默认入口指向 UMD，直接使用 ESM 入口以兼容 Node 和浏览器。
import { parse } from "pptxtojson/dist/index.js";
import type { PptxPresentation } from "../types.js";
import { extractSlideText } from "./sanitize.js";
import { validatePptx } from "./source.js";

export async function parsePptx(buffer: ArrayBuffer): Promise<PptxPresentation> {
  validatePptx(buffer);
  const { slides, size, themeColors, usedFonts } = await parse(buffer, {
    imageMode: "blob",
    videoMode: "blob",
    audioMode: "blob",
  });
  const presentation: PptxPresentation = {
    slides,
    themeColors,
    usedFonts,
    slideTexts: [],
    size: {
      width: Number.isFinite(size?.width) && size.width > 0 ? size.width : 960,
      height: Number.isFinite(size?.height) && size.height > 0 ? size.height : 540,
    },
  };
  try {
    presentation.slideTexts = slides.map(extractSlideText);
    return presentation;
  } catch (error) {
    releasePptxResources(presentation);
    throw error;
  }
}

export function releasePptxResources(presentation: PptxPresentation) {
  const urls = new Set<string>();
  function collect(value?: string) {
    if (value?.startsWith("blob:")) urls.add(value);
  }
  function collectFill(fill: Fill | null) {
    if (fill?.type === "image") collect(fill.value.blob);
  }
  function visit(element: Element) {
    switch (element.type) {
      case "group":
      case "diagram":
        element.elements.forEach(visit);
        break;
      case "shape":
      case "text":
        collectFill(element.fill);
        break;
      case "image":
      case "audio":
      case "video":
        collect(element.blob);
        break;
      case "math":
        collect(element.picBlob);
    }
  }
  for (const slide of presentation.slides) {
    collectFill(slide.fill);
    slide.layoutElements.forEach(visit);
    slide.elements.forEach(visit);
  }
  for (const url of urls) URL.revokeObjectURL(url);
}
