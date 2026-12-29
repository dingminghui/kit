import type { Fill, Image, Text } from "pptxtojson";
import type {
  EditablePresentation,
  PptxElement,
  PptxPresentation,
  PptxSize,
  PptxSlideData,
} from "../types.js";
import { extractSlideText } from "./sanitize.js";

export const DEFAULT_STREAM_SLIDE_SIZE: PptxSize = { width: 720, height: 405 };

export type StreamSlideFill =
  { type: "color"; value: string } | { type: "image"; value: { url: string; opacity?: number } };

export interface StreamImageElement {
  type: "image";
  id: string;
  name?: string;
  role?: "background" | "graphic" | "content_image";
  locked?: boolean;
  order: number;
  left: number;
  top: number;
  width: number;
  height: number;
  rotate?: number;
  opacity?: number;
  url: string;
  geom?: string;
}

export interface StreamTextRun {
  text: string;
  color?: string;
  fontSize?: number;
  fontFamily?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}

export interface StreamTextElement {
  type: "text";
  id: string;
  name?: string;
  locked?: boolean;
  order: number;
  left: number;
  top: number;
  width: number;
  height: number;
  rotate?: number;
  align?: "left" | "center" | "right";
  vAlign?: "top" | "mid" | "down";
  wrap?: boolean;
  runs?: StreamTextRun[];
  content?: string;
}

export type StreamElement = StreamImageElement | StreamTextElement;

export interface StreamSlide {
  slideId: string;
  index?: number;
  pageType?: string;
  title?: string;
  fill?: StreamSlideFill;
  note?: string;
  elements: StreamElement[];
}

export interface StreamPresentation {
  taskId: string;
  title?: string;
  size?: PptxSize;
  themeColors?: string[];
  slides: StreamSlide[];
}

export type StreamSseEvent =
  | {
      type: "init";
      taskId: string;
      title?: string;
      totalSlides: number;
      size?: PptxSize;
      themeColors?: string[];
    }
  | { type: "status"; taskId: string; stage?: string; message: string }
  | { type: "slide_ready"; taskId: string; index: number; slide: StreamSlide }
  | { type: "slide_error"; taskId: string; index: number; message: string }
  | {
      type: "complete";
      taskId: string;
      totalSlides: number;
      succeeded: number;
      failedIndexes: number[];
    }
  | { type: "error"; taskId: string; message: string };

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildRunStyle(run: StreamTextRun) {
  const styles: string[] = [];
  if (run.color) styles.push(`color: ${run.color}`);
  if (run.fontSize && Number.isFinite(run.fontSize)) styles.push(`font-size: ${run.fontSize}pt`);
  if (run.fontFamily) styles.push(`font-family: ${run.fontFamily}`);
  if (run.bold) styles.push("font-weight: bold");
  if (run.italic) styles.push("font-style: italic");
  if (run.underline) styles.push("text-decoration: underline");
  return styles.join("; ");
}

function runsToHtml(runs: StreamTextRun[], align: StreamTextElement["align"] = "left") {
  const paragraphs: string[][] = [[]];
  for (const run of runs) {
    const style = escapeHtml(buildRunStyle(run));
    const lines = run.text.split("\n");
    lines.forEach((line, lineIndex) => {
      if (lineIndex > 0) paragraphs.push([]);
      const escaped = escapeHtml(line);
      const html = style ? `<span style="${style}">${escaped}</span>` : `<span>${escaped}</span>`;
      paragraphs[paragraphs.length - 1].push(html);
    });
  }
  return paragraphs
    .map((parts) => `<p style="text-align: ${align};">${parts.join("")}</p>`)
    .join("");
}

function toSlideFill(fill?: StreamSlideFill): Fill {
  if (!fill) return { type: "color", value: "#ffffff" };
  if (fill.type === "color") return { type: "color", value: fill.value };
  const isDataUri = fill.value.url.startsWith("data:");
  return {
    type: "image",
    value: {
      ref: "",
      base64: isDataUri ? fill.value.url : "",
      blob: isDataUri ? "" : fill.value.url,
      opacity: fill.value.opacity ?? 1,
    },
  };
}

function toPptxImage(item: StreamImageElement): PptxElement {
  const isDataUri = item.url.startsWith("data:");
  const image: Image = {
    type: "image",
    id: item.id,
    ref: "",
    order: item.order,
    left: item.left,
    top: item.top,
    width: item.width,
    height: item.height,
    rotate: item.rotate ?? 0,
    isFlipH: false,
    isFlipV: false,
    opacity: item.opacity ?? 1,
    geom: item.geom ?? "rect",
    borderColor: "transparent",
    borderWidth: 0,
    borderType: "solid",
    borderStrokeDasharray: "",
    blob: isDataUri ? "" : item.url,
    base64: isDataUri ? item.url : "",
  };
  return {
    ...image,
    name: item.name,
    role: item.role,
    locked: item.locked,
  };
}

function toPptxText(item: StreamTextElement): PptxElement {
  const content = item.runs ? runsToHtml(item.runs, item.align) : (item.content ?? "");
  const text: Text = {
    type: "text",
    id: item.id,
    name: item.name ?? "文本框",
    order: item.order,
    left: item.left,
    top: item.top,
    width: item.width,
    height: item.height,
    rotate: item.rotate ?? 0,
    content,
    fill: { type: "color", value: "transparent" },
    borderColor: "transparent",
    borderWidth: 0,
    borderType: "solid",
    borderStrokeDasharray: "",
    isFlipH: false,
    isFlipV: false,
    vAlign: item.vAlign ?? "top",
    isVertical: false,
    wrap: item.wrap ?? true,
  };
  return {
    ...text,
    locked: item.locked,
  };
}

export function normalizeStreamSlide(slide: StreamSlide): PptxSlideData {
  const elements = slide.elements.map((item) =>
    item.type === "image" ? toPptxImage(item) : toPptxText(item),
  );
  return {
    slideId: slide.slideId,
    fill: toSlideFill(slide.fill),
    note: slide.note ?? "",
    elements,
    layoutElements: [],
  };
}

export function normalizeStreamPresentation(input: StreamPresentation): PptxPresentation {
  const size = input.size ?? DEFAULT_STREAM_SLIDE_SIZE;
  const slides = input.slides.map(normalizeStreamSlide);
  return {
    slides,
    size: {
      width:
        Number.isFinite(size.width) && size.width > 0
          ? size.width
          : DEFAULT_STREAM_SLIDE_SIZE.width,
      height:
        Number.isFinite(size.height) && size.height > 0
          ? size.height
          : DEFAULT_STREAM_SLIDE_SIZE.height,
    },
    themeColors: input.themeColors ?? [],
    usedFonts: [],
    slideTexts: slides.map(extractSlideText),
  };
}

export function serializePresentationForSave(
  presentation: EditablePresentation,
): EditablePresentation {
  return structuredClone(presentation);
}

export interface PptxStreamState {
  status: "idle" | "streaming" | "completed" | "error";
  taskId?: string;
  title?: string;
  stage?: string;
  message?: string;
  totalSlides: number;
  readySlideIds: string[];
  failedSlides: Record<number, string>;
  error?: string;
  presentation: PptxPresentation | null;
}

export function createStreamState(): PptxStreamState {
  return {
    status: "idle",
    totalSlides: 0,
    readySlideIds: [],
    failedSlides: {},
    presentation: null,
  };
}

export function reduceStreamEvent(state: PptxStreamState, event: StreamSseEvent): PptxStreamState {
  if (event.type === "init") {
    return {
      ...createStreamState(),
      status: "streaming",
      taskId: event.taskId,
      title: event.title,
      totalSlides: event.totalSlides,
      presentation: normalizeStreamPresentation({ ...event, slides: [] }),
    };
  }
  if (state.taskId && event.taskId !== state.taskId) return state;
  if (state.status === "completed" || state.status === "error") return state;
  switch (event.type) {
    case "status":
      return {
        ...state,
        status: "streaming",
        taskId: event.taskId,
        stage: event.stage,
        message: event.message,
      };
    case "slide_ready": {
      const doc = state.presentation;
      if (!doc) return state;
      const { slideId } = event.slide;
      if (state.readySlideIds.includes(slideId)) return state;
      const slide = { ...normalizeStreamSlide(event.slide), index: event.index };
      // 并发生成可乱序到达，中间失败的页不占用数组下标。
      const slides = doc.slides.slice();
      const slideTexts = doc.slideTexts.slice();
      const readySlideIds = state.readySlideIds.slice();
      const next = slides.findIndex(
        (item) => typeof item.index === "number" && item.index > event.index,
      );
      const at = next < 0 ? slides.length : next;
      slides.splice(at, 0, slide);
      slideTexts.splice(at, 0, extractSlideText(slide));
      readySlideIds.splice(at, 0, slideId);
      const failedSlides = { ...state.failedSlides };
      delete failedSlides[event.index];
      return {
        ...state,
        readySlideIds,
        failedSlides,
        presentation: { ...doc, slides, slideTexts },
      };
    }
    case "slide_error":
      return { ...state, failedSlides: { ...state.failedSlides, [event.index]: event.message } };
    case "complete":
      return { ...state, status: "completed", totalSlides: event.totalSlides };
    case "error":
      return {
        ...state,
        status: "error",
        taskId: event.taskId,
        error: event.message,
        message: event.message,
      };
  }
}
