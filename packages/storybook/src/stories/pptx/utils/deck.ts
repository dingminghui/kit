import type { PptxElement, PptxPresentation, PptxSlideData } from "@kit/pptx";
import { parsePptx } from "@kit/pptx";

export const DECK_FINAL_URL = "/samples/pptx/deck_final.pptx";
export const DECK_FINAL_TITLE = "左乙拉西坦：癫痫规范化治疗的循证证据链";

export function pageId(page: number) {
  return "deck-slide-" + page;
}

export async function loadDeckFinal(): Promise<PptxPresentation> {
  const response = await fetch(DECK_FINAL_URL);
  if (!response.ok) throw new Error(`加载样例失败（HTTP ${response.status}）`);
  const buffer = await response.arrayBuffer();
  const parsed = await parsePptx(buffer);
  return {
    ...parsed,
    slides: parsed.slides.map((slide, index) => ({
      ...slide,
      slideId: pageId(index + 1),
    })),
  };
}

/** 为真实幻灯片构造可视化重生成版本，便于直观对比并验证撤销回退 */
export function buildRegeneratedSlide(
  baseSlide: PptxSlideData,
  page: number,
  revision: number,
  width: number,
): PptxSlideData {
  const accentColors = ["#1d4ed8", "#0f766e", "#7c3aed", "#b45309"];
  const tintColors = ["#f8fafc", "#f0fdf4", "#f5f3ff", "#fffbeb"];
  const accent = accentColors[(revision - 1) % accentColors.length];
  const bg = tintColors[(revision - 1) % tintColors.length];
  const maxOrder = baseSlide.elements.reduce((max, item) => Math.max(max, item.order ?? 0), 0);

  const badge: PptxElement = {
    type: "text",
    id: `ai-regen-badge-${page}-${revision}`,
    name: `AI 重生成标注 v${revision}`,
    order: maxOrder + 1,
    left: Math.max(16, width - 224),
    top: 14,
    width: 208,
    height: 28,
    rotate: 0,
    content: `<p style="text-align: center;"><span style="color: #ffffff; font-size: 11pt; font-weight: bold;">AI 已重生成 · 第 ${page} 页 v${revision}</span></p>`,
    fill: { type: "color", value: accent },
    borderColor: accent,
    borderWidth: 0,
    borderType: "solid",
    borderStrokeDasharray: "",
    isFlipH: false,
    isFlipV: false,
    vAlign: "mid",
    isVertical: false,
    wrap: false,
  };

  return {
    ...structuredClone(baseSlide),
    slideId: pageId(page),
    fill: { type: "color", value: bg },
    elements: [...structuredClone(baseSlide.elements), badge],
  };
}
