import type PptxGenJS from "pptxgenjs";
import type { Image } from "pptxtojson";
import type {
  EditableElement,
  EditablePresentation,
  EditableSlide,
  PptxExportResult,
  PptxExportWarning,
  PptxExportWarningSeverity,
  TextElement,
} from "../types.js";
import { addChart, addTable } from "./export/data.js";
import type { LoadedImage } from "./export/media.js";
import { imageLoader } from "./export/media.js";
import type { GradientPatch } from "./export/ooxml.js";
import { applyOoxmlPatches, buildGradientXml } from "./export/ooxml.js";
import { fallbackShapeType, findPresetShapeType } from "./export/shapes.js";
import type { Warn } from "./export/styles.js";
import { outline, pxToIn, shadowProps, solidFill, verticalAlign } from "./export/styles.js";
import { extractRoundRectRadiusIn, svgPathToShapePoints } from "./export/svgPath.js";
import { expandGroup } from "./group.js";
import { htmlToRuns } from "./htmlToRuns.js";
import type { AssetRegistry } from "./normalize.js";
import { extractPlainText } from "./sanitize.js";
import { pptxBlob } from "./source.js";

type Box = { x: number; y: number; w: number; h: number };

interface Context {
  slideNumber: number;
  slide: PptxGenJS.Slide;
  shapes: typeof PptxGenJS.ShapeType;
  load: ReturnType<typeof imageLoader>;
  ooxmlPatches: GradientPatch[];
  nextMarkerId: () => number;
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

const CUST_GEOM_SHAPE = "custGeom" as PptxGenJS.SHAPE_NAME;

function resolveShapeGeometry(
  ctx: Context,
  item: Extract<TextElement, { type: "shape" }>,
  warn: Warn,
): {
  shape: PptxGenJS.SHAPE_NAME;
  points?: PptxGenJS.ShapeProps["points"];
  rectRadius?: number;
} {
  const { shapType, path, width, height, pathViewBox } = item;
  const preferPath = shapType === "custom" || shapType === "custGeom" || shapType === "blockArc";
  const fromPath = () => {
    if (!path) return;
    const points = svgPathToShapePoints(path, width, height, pathViewBox);
    if (points) return { shape: CUST_GEOM_SHAPE, points };
  };
  const fromPreset = () => {
    const shape = findPresetShapeType(ctx.shapes, shapType);
    if (shape) return { shape, rectRadius: extractRoundRectRadiusIn(item) };
  };
  const geometry = preferPath ? (fromPath() ?? fromPreset()) : (fromPreset() ?? fromPath());
  return geometry ?? { shape: fallbackShapeType(ctx.shapes, shapType, warn) };
}

function resolveShapeFill(
  ctx: Context,
  item: TextElement,
  warn: Warn,
  objectName?: string,
): { fill: PptxGenJS.ShapeFillProps; objectName?: string } {
  const { fill } = item;
  if (fill?.type === "image") return { fill: { type: "none" }, objectName };
  const gradXml = fill?.type === "gradient" && buildGradientXml(fill);
  if (gradXml) {
    const markerName = `__kit_grad_${ctx.nextMarkerId()}`;
    ctx.ooxmlPatches.push({
      slideNumber: ctx.slideNumber,
      target: "shape",
      markerName,
      restoreName: objectName ?? item.name ?? item.type,
      gradXml,
    });
    return { fill: { color: "000000" }, objectName: markerName };
  }
  return { fill: solidFill(fill, warn) ?? { type: "none" }, objectName };
}

async function addText(ctx: Context, item: TextElement, box: Box, warn: Warn, objectName?: string) {
  const { textInset: m } = item;
  const runs = htmlToRuns(item.content || "", warn);
  const line = outline(item);
  const shadow = shadowProps(item.shadow);

  // 形状/文本框带图片填充时先导出底层图片，若仍有文字或边框则在上方叠加透明载体。
  if (item.fill?.type === "image") {
    const loaded = await ctx.load(item.fill.value.blob, item.fill.value.base64);
    if (loaded) {
      const imageOnly = !runs.length && !line;
      const rounding =
        item.type === "shape" && (item.shapType === "ellipse" || item.shapType === "roundRect");
      ctx.slide.addImage({
        ...box,
        data: loaded.data,
        objectName,
        rotate: item.rotate,
        flipH: item.isFlipH,
        flipV: item.isFlipV,
        rounding: rounding || undefined,
        shadow: imageOnly ? shadow : undefined,
      });
      if (imageOnly) return;
    } else {
      warn("形状的图片填充读取失败，已跳过", "shape-image-fill-skipped", "skipped");
    }
  }

  const geom = item.type === "shape" ? resolveShapeGeometry(ctx, item, warn) : undefined;
  const options: PptxGenJS.TextPropsOptions & {
    points?: PptxGenJS.ShapeProps["points"];
    rectRadius?: number;
  } = {
    ...box,
    shape: geom?.shape,
    points: geom?.points,
    rectRadius: geom?.rectRadius,
    ...resolveShapeFill(ctx, item, warn, objectName),
    isTextBox: item.type === "text",
    flipH: item.isFlipH,
    flipV: item.isFlipV,
    rotate: item.rotate,
    valign: verticalAlign(item.vAlign),
    wrap: item.wrap,
    vert: item.textDirection ?? (item.type === "text" && item.isVertical ? "eaVert" : "horz"),
    // pptxgenjs 4.0.1 写入文本框时按左、右、下、上的顺序读取点值。
    margin: m ? [m.l, m.r, m.b, m.t] : 0,
    line,
    shadow,
  };
  if (geom?.shape && !runs.length) {
    ctx.slide.addShape(geom.shape, options as PptxGenJS.ShapeProps);
  } else {
    ctx.slide.addText(runs, options);
  }
}

function imageCrop(rect: Image["rect"], box: Box, loaded: LoadedImage, warn: Warn) {
  if (!rect) return;
  const [left, top, right, bottom] = [rect.l, rect.t, rect.r, rect.b].map((edge) =>
    Math.max(0, edge ?? 0),
  );
  if (!left && !top && !right && !bottom) return;
  const visibleW = 100 - left - right;
  const visibleH = 100 - top - bottom;
  if (!loaded.width || !loaded.height || visibleW <= 0 || visibleH <= 0) {
    warn("无法获取原图尺寸或裁切区域无效，已导出完整图片", "image-crop-skipped", "lossy");
    return;
  }

  // pptxgenjs 按完整图尺寸计算 a:srcRect，显示尺寸由 sizing 指定。
  const w = box.w / (visibleW / 100);
  const h = box.h / (visibleH / 100);
  return {
    w,
    h,
    sizing: { type: "crop" as const, x: w * (left / 100), y: h * (top / 100), w: box.w, h: box.h },
  };
}

function addImageElement(
  slide: PptxGenJS.Slide,
  item: Image,
  box: Box,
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
    ...imageCrop(item.rect, box, loaded, warn),
  };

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
        await addText(ctx, item, box, warn, objectName);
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

async function setBackground(ctx: Context, fill: EditableSlide["fill"]) {
  const { slide, slideNumber, warn } = ctx;
  if (fill?.type === "image") {
    const loaded = await ctx.load(fill.value.blob, fill.value.base64);
    if (loaded) slide.background = { data: loaded.data };
    else warn("背景图片读取失败，已跳过", "background-image-failed", "skipped");
    return;
  }
  const gradXml = fill?.type === "gradient" && buildGradientXml(fill);
  if (gradXml) {
    slide.background = { color: "FFFFFF" };
    ctx.ooxmlPatches.push({ slideNumber, target: "background", gradXml });
    return;
  }
  const color = solidFill(fill, warn);
  if (color && color.transparency < 100) slide.background = color;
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
  const ooxmlPatches: GradientPatch[] = [];
  let markerCounter = 0;
  const nextMarkerId = () => ++markerCounter;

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
    const ctx = {
      slideNumber,
      slide,
      load,
      warn,
      shapes: pptx.ShapeType,
      ooxmlPatches,
      nextMarkerId,
    };
    await setBackground(ctx, source.fill);
    await addElements(ctx, [...source.layoutElements, ...source.elements]);
    const note = extractPlainText(source.note ?? "");
    if (note) slide.addNotes(note);
  }
  const rawBuffer = await pptx.write({ outputType: "arraybuffer" });
  if (!(rawBuffer instanceof ArrayBuffer)) throw new Error("生成的演示文稿格式无效");
  const buffer = await applyOoxmlPatches(rawBuffer, ooxmlPatches, slides.length);
  return { blob: pptxBlob(buffer), buffer, warnings };
}
