// 包的默认入口指向 UMD，直接使用 ESM 入口以兼容 Node 和浏览器。
import { parse } from "pptxtojson/dist/index.js";
import type { PptxPresentation } from "../types.js";
import { collectPresentationFonts } from "./fonts.js";
import { AssetRegistry } from "./normalize.js";
import { attachPreservedNativeOoxml } from "./ooxmlPreserve.js";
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
    usedFonts: collectPresentationFonts(usedFonts, slides),
    slideTexts: [],
    size: {
      width: Number.isFinite(size?.width) && size.width > 0 ? size.width : 960,
      height: Number.isFinite(size?.height) && size.height > 0 ? size.height : 540,
    },
  };
  try {
    await attachPreservedNativeOoxml(buffer, slides);
    presentation.slideTexts = slides.map(extractSlideText);
    return presentation;
  } catch (error) {
    releasePptxResources(presentation);
    throw error;
  }
}

export function releasePptxResources(presentation: PptxPresentation) {
  new AssetRegistry(presentation).dispose();
}
