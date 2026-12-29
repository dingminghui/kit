import type PptxGenJS from "pptxgenjs";
import type { Image } from "pptxtojson";
import type {
  EditableElement,
  EditablePresentation,
  PptxExportResult,
  PptxExportWarning,
  PptxExportWarningSeverity,
  TextElement,
} from "../types.js";
import { addChart, addTable } from "./export/data.js";
import type { LoadedImage } from "./export/media.js";
import { imageLoader } from "./export/media.js";
import { resolveShapeType } from "./export/shapes.js";
import type { Warn } from "./export/styles.js";
import { outline, pxToIn, shadowProps, solidFill, verticalAlign } from "./export/styles.js";
import { expandGroup } from "./group.js";
import { htmlToRuns } from "./htmlToRuns.js";
import type { AssetRegistry } from "./normalize.js";
import { extractPlainText } from "./sanitize.js";
import { pptxBlob } from "./source.js";

interface Context {
  slide: PptxGenJS.Slide;
  shapes: typeof PptxGenJS.ShapeType;
  load: ReturnType<typeof imageLoader>;
  warn: (
    message: string,
    code: string,
    severity: PptxExportWarningSeverity,
    item?: EditableElement,
  ) => void;
}

function buildObjectName(item: EditableElement, groupPrefix?: string) {
  if (!groupPrefix) return item.name;
  return `${groupPrefix}/${item.name || item.type}`;
}

function addText(
  ctx: Context,
  item: TextElement,
  box: PptxGenJS.PositionProps,
  warn: Warn,
  objectName?: string,
) {
  const { textInset: m } = item;
  const shape =
    item.type === "shape" ? resolveShapeType(ctx.shapes, item.shapType, warn) : undefined;
  const options: PptxGenJS.TextPropsOptions = {
    ...box,
    shape,
    objectName,
    isTextBox: item.type === "text",
    flipH: item.isFlipH,
    flipV: item.isFlipV,
    rotate: item.rotate,
    valign: verticalAlign(item.vAlign),
    wrap: item.wrap,
    vert: item.textDirection ?? (item.type === "text" && item.isVertical ? "eaVert" : "horz"),
    // pptxgenjs 4.0.1 写入文本框时按左、右、下、上的顺序读取点值。
    margin: m ? [m.l, m.r, m.b, m.t] : 0,
    fill: solidFill(item.fill, warn) ?? { type: "none" },
    line: outline(item),
    shadow: shadowProps(item.shadow),
  };
  const runs = htmlToRuns(item.content || "", warn);
  if (shape && !runs.length) ctx.slide.addShape(shape, options);
  else ctx.slide.addText(runs, options);
}

function addImageElement(
  slide: PptxGenJS.Slide,
  item: Image,
  box: { x: number; y: number; w: number; h: number },
  loaded: LoadedImage,
  warn: Warn,
  objectName?: string,
) {
  const options: PptxGenJS.ImageProps = {
    ...box,
    data: loaded.data,
    objectName,
    rotate: item.rotate,
    flipH: item.isFlipH,
    flipV: item.isFlipV,
    transparency: 100 * (1 - (item.opacity ?? 1)),
  };

  if (item.rect) {
    const l = Math.max(0, item.rect.l ?? 0);
    const t = Math.max(0, item.rect.t ?? 0);
    const r = Math.max(0, item.rect.r ?? 0);
    const b = Math.max(0, item.rect.b ?? 0);
    if (l > 0 || t > 0 || r > 0 || b > 0) {
      const visibleW = 100 - l - r;
      const visibleH = 100 - t - b;
      if (!loaded.width || !loaded.height || visibleW <= 0 || visibleH <= 0) {
        warn("无法获取原图尺寸或裁切区域无效，已导出完整图片", "image-crop-skipped", "lossy");
      } else {
        // pptxgenjs 以 w/h 为完整图尺寸计算 a:srcRect，再把 sizing.w/h 作为最终显示框尺寸。
        const fullW = box.w / (visibleW / 100);
        const fullH = box.h / (visibleH / 100);
        options.w = fullW;
        options.h = fullH;
        options.sizing = {
          type: "crop",
          x: fullW * (l / 100),
          y: fullH * (t / 100),
          w: box.w,
          h: box.h,
        };
      }
    }
  }

  if (item.geom === "ellipse" || item.geom === "roundRect") {
    options.rounding = true;
  } else if (item.geom && item.geom !== "rect") {
    warn(
      `图片形状遮罩（${item.geom}）暂不支持导出，已退化为矩形`,
      "image-mask-unsupported",
      "lossy",
    );
  }

  slide.addImage(options);
}

async function addElements(ctx: Context, items: EditableElement[], groupPrefix?: string) {
  const { slide, load } = ctx;
  for (const item of [...items].sort((a, b) => a.order - b.order)) {
    const warn: Warn = (message, code, severity) => ctx.warn(message, code, severity, item);
    const objectName = buildObjectName(item, groupPrefix);
    const { left: x, top: y } = item;
    const box = { x: pxToIn(x), y: pxToIn(y), w: pxToIn(item.width), h: pxToIn(item.height) };
    switch (item.type) {
      case "group":
      case "diagram":
        if (item.type === "diagram" && !item.elements.length) {
          warn("图示缺少可导出的子元素，已跳过", "diagram-empty-skipped", "skipped");
        } else {
          ctx.warn("组合已拍平为独立元素", "group-flattened", "info");
          const label = item.name || (item.type === "diagram" ? "图示" : "组合");
          const nextPrefix = groupPrefix ? `${groupPrefix}/${label}` : label;
          await addElements(ctx, expandGroup(item), nextPrefix);
        }
        break;
      case "text":
      case "shape":
        addText(ctx, item, box, warn, objectName);
        break;
      case "image": {
        const loaded = await load(item.blob, item.base64);
        if (!loaded) warn("图片读取失败，已跳过", "image-load-failed", "skipped");
        else addImageElement(slide, item, box, loaded, warn, objectName);
        break;
      }
      case "table":
        addTable(slide, item, box, warn, objectName);
        break;
      case "chart":
        addChart(slide, item, box, warn);
        break;
      case "math": {
        const loaded = await load(item.picBlob, item.picBase64);
        if (loaded) {
          slide.addImage({ ...box, data: loaded.data, objectName });
          warn("公式已转换为图片", "math-rasterized", "info");
        } else {
          warn("公式缺少可用图片，已跳过", "math-skipped", "skipped");
        }
        break;
      }
      case "audio":
        warn("暂不支持导出音频，已跳过", "media-skipped", "skipped");
        break;
      case "video":
        warn("暂不支持导出视频，已跳过", "media-skipped", "skipped");
        break;
    }
  }
}

export async function exportPptx(
  presentation: EditablePresentation,
  assets?: AssetRegistry,
): Promise<PptxExportResult> {
  const { default: Pptx } = await import("pptxgenjs");
  const pptx = new Pptx();
  const { size, slides } = presentation;
  pptx.defineLayout({ name: "CUSTOM", width: pxToIn(size.width), height: pxToIn(size.height) });
  pptx.layout = "CUSTOM";
  const load = imageLoader(assets);
  const warnings: PptxExportWarning[] = [];
  const seenWarnings = new Set<string>();

  for (const [index, source] of slides.entries()) {
    const slideNumber = index + 1;
    const slide = pptx.addSlide();
    function warn(
      message: string,
      code: string,
      severity: PptxExportWarningSeverity,
      item?: EditableElement,
    ) {
      const elementId = code === "group-flattened" ? undefined : item?.uid;
      const dedupeKey = `${slideNumber}:${code}:${elementId ?? ""}`;
      if (seenWarnings.has(dedupeKey)) return;
      seenWarnings.add(dedupeKey);
      warnings.push({
        slideNumber,
        elementId,
        elementType: code === "group-flattened" ? "group" : item?.type,
        message,
        code,
        severity,
      });
    }
    const slideWarn: Warn = (message, code, severity) => warn(message, code, severity);
    const { fill } = source;
    if (fill?.type === "image") {
      const loaded = await load(fill.value.blob, fill.value.base64);
      if (loaded) slide.background = { data: loaded.data };
      else slideWarn("背景图片读取失败，已跳过", "background-image-failed", "skipped");
    } else {
      const color = solidFill(fill, slideWarn);
      if (color && color.transparency < 100) slide.background = color;
    }
    await addElements({ slide, load, warn, shapes: pptx.ShapeType }, [
      ...source.layoutElements,
      ...source.elements,
    ]);
    const note = extractPlainText(source.note ?? "");
    if (note) slide.addNotes(note);
  }
  const buffer = await pptx.write({ outputType: "arraybuffer" });
  if (!(buffer instanceof ArrayBuffer)) throw new Error("生成的演示文稿格式无效");
  return { blob: pptxBlob(buffer), buffer, warnings };
}
