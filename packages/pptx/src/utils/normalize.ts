import type {
  AssetRecord,
  EditableElement,
  EditablePresentation,
  EditableSlide,
  PptxElement,
  PptxPresentation,
  PptxSlideData,
} from "../types.js";
import { extractSlideText } from "./sanitize.js";

export function normalizeElements(elements: PptxElement[], parent: string): EditableElement[] {
  return [...elements]
    .sort((a, b) => a.order - b.order)
    .map((element, order) => {
      const uid = `${parent}/${order}`;
      const item = { ...element, uid, order };
      if (element.type === "group" || element.type === "diagram")
        return { ...item, elements: normalizeElements(element.elements, uid) };
      return item;
    }) as EditableElement[];
}

export function normalizeSlide(slide: PptxSlideData, fallbackId: string): EditableSlide {
  const slideId = slide.slideId || fallbackId;
  const layoutElements = normalizeElements(slide.layoutElements, slideId + "/layout");
  for (const item of layoutElements) item.order -= layoutElements.length;
  const elements = normalizeElements(slide.elements, slideId);
  const normalized = { ...slide, slideId, layoutElements, elements };
  delete normalized.sourceSlideNumber;
  return normalized;
}

export function normalizePresentation(presentation: PptxPresentation): EditablePresentation {
  const slides = presentation.slides.map((slide, index) => ({
    ...normalizeSlide(slide, "slide-" + index),
    sourceSlideNumber: slide.sourceSlideNumber ?? index + 1,
  }));
  return { ...presentation, slides, slideTexts: slides.map(extractSlideText) };
}

export class AssetRegistry {
  private records = new Map<string, AssetRecord>();

  constructor(presentation?: PptxPresentation) {
    if (presentation) this.collect(presentation.slides);
  }

  collect(value: unknown, key = "") {
    this.visit(value, key, (url) => this.add(url));
  }

  replace(value: unknown) {
    const active = new Set<string>();
    this.visit(value, "", (url) => active.add(url));
    for (const url of this.records.keys()) {
      if (active.has(url)) continue;
      URL.revokeObjectURL(url);
      this.records.delete(url);
    }
    for (const url of active) this.add(url);
  }

  private visit(value: unknown, key: string, onUrl: (url: string) => void) {
    if (
      (key === "blob" || key === "picBlob" || key === "posterBlob") &&
      typeof value === "string" &&
      value.startsWith("blob:")
    ) {
      onUrl(value);
      return;
    }
    if (value && typeof value === "object") {
      for (const [name, child] of Object.entries(value)) this.visit(child, name, onUrl);
    }
  }

  private add(url: string, blob?: Blob) {
    const existing = this.records.get(url);
    if (existing) return existing;
    const record = { id: "asset-" + this.records.size, url, blob, mime: blob?.type };
    this.records.set(url, record);
    return record;
  }

  getBlob(url: string) {
    return this.records.get(url)?.blob;
  }

  registerBlob(blob: Blob) {
    return this.add(URL.createObjectURL(blob), blob);
  }

  dispose() {
    for (const url of this.records.keys()) URL.revokeObjectURL(url);
    this.records.clear();
  }
}
