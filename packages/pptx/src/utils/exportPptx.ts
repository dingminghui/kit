import type PptxGenJS from "pptxgenjs";
import type { Image } from "pptxtojson";
import type {
  EditableElement,
  EditablePresentation,
  EditableSlide,
  PptxExportOptions,
  PptxExportResult,
  PptxExportWarning,
  PptxExportWarningSeverity,
  TextElement,
} from "../types.js";
import { addChart, addTable } from "./export/data.js";
import type { LoadedImage } from "./export/media.js";
import { imageLoader, loadMedia, mediaPoster } from "./export/media.js";
import type { ObjectPatch, SlidePatch } from "./export/ooxml.js";
import { applyOoxmlPatches, buildGradient, buildPattern } from "./export/ooxml.js";
import { fallbackShapeType, findPresetShapeType } from "./export/shapes.js";
import type { Warn } from "./export/styles.js";
import { outline, pxToIn, shadowProps, solidFill, verticalAlign } from "./export/styles.js";
import { extractRoundRectRadiusIn, svgPathToShapePoints } from "./export/svgPath.js";
import { expandGroup } from "./group.js";
import { htmlToRuns } from "./htmlToRuns.js";
import { collectSourceWarnings } from "./inspect.js";
import type { AssetRegistry } from "./normalize.js";
import { extractPlainText } from "./sanitize.js";
import { pptxBlob } from "./source.js";

type Box = { x: number; y: number; w: number; h: number };

interface Context {
  slideNumber: number;
  slide: PptxGenJS.Slide;
  shapes: typeof PptxGenJS.ShapeType;
  assets?: AssetRegistry;
  load: ReturnType<typeof imageLoader>;
  ooxmlPatches: SlidePatch[];
  nextMarkerId: () => number;
  warn: (
    message: string,
    code: string,
    severity: PptxExportWarningSeverity,
    item?: EditableElement,
  ) => void;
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
  item: TextElement,
  warn: Warn,
  patch: ObjectPatch,
): PptxGenJS.ShapeFillProps {
  const { fill } = item;
  if (fill?.type === "image") return { type: "none" };
  if (fill?.type === "gradient") {
    patch.gradient = buildGradient(fill) ?? undefined;
    if (patch.gradient) return { color: "000000" };
  }
  if (fill?.type === "pattern") {
    patch.gradient = buildPattern(fill) ?? undefined;
    if (patch.gradient) return { color: "000000" };
  }
  return solidFill(fill, warn) ?? { type: "none" };
}

async function addText(ctx: Context, item: TextElement, box: Box, warn: Warn, patch: ObjectPatch) {
  const objectName = patch.markerName;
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
    objectName,
    fill: resolveShapeFill(item, warn, patch),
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
  ctx: Context,
  item: Image,
  box: Box,
  loaded: LoadedImage,
  warn: Warn,
  patch: ObjectPatch,
) {
  const options: PptxGenJS.ImageProps = {
    ...box,
    data: loaded.data,
    objectName: patch.markerName,
    rotate: item.rotate,
    flipH: item.isFlipH,
    flipV: item.isFlipV,
    transparency: 100 * (1 - (item.opacity ?? 1)),
    ...imageCrop(item.rect, box, loaded, warn),
  };

  if (item.geom && item.geom !== "rect") {
    if (
      (Object.hasOwn(ctx.shapes, item.geom) &&
        item.geom !== "custGeom" &&
        item.geom !== "folderCorner") ||
      extraPresets.has(item.geom)
    )
      patch.mask = item.geom;
    else warn(`图片遮罩名称「${item.geom}」无效，已改用矩形`, "image-mask-unsupported", "lossy");
  }
  ctx.slide.addImage(options);
}

// pptxgenjs 的枚举缺少连接符和部分标准预设。
const extraPresets = new Set([
  "foldedCorner",
  "straightConnector1",
  "bentConnector2",
  "bentConnector3",
  "bentConnector4",
  "bentConnector5",
  "curvedConnector2",
  "curvedConnector3",
  "curvedConnector4",
  "curvedConnector5",
]);

async function addElements(ctx: Context, items: EditableElement[]): Promise<string[]> {
  const { slide, load, slideNumber } = ctx;
  const markers: string[] = [];
  for (const item of [...items].sort((a, b) => a.order - b.order)) {
    const warn: Warn = (message, code, severity) => ctx.warn(message, code, severity, item);
    const objectName = `__kit_object_${ctx.nextMarkerId()}`;
    if (item.type === "group" || item.type === "diagram") {
      if (
        item.type === "diagram" ||
        item.elements.some((child) => child.type === "diagram") ||
        !(item.width > 0 && item.height > 0)
      ) {
        if (item.type === "diagram" && !item.elements.length)
          warn("图示缺少可导出的子元素，已跳过", "diagram-empty-skipped", "skipped");
        else if (item.type === "group")
          warn("组合包含图示或尺寸无效，已按独立元素导出", "group-flattened", "info");
        markers.push(...(await addElements(ctx, expandGroup(item))));
      } else {
        const children = await addElements(ctx, item.elements);
        ctx.ooxmlPatches.push({
          slideNumber,
          target: "group",
          group: item,
          markerName: objectName,
          children,
        });
        markers.push(objectName);
      }
      continue;
    }
    const patch: ObjectPatch & { slideNumber: number } = {
      slideNumber,
      target: "object",
      markerName: objectName,
      restoreName: item.name || item.type,
    };
    ctx.ooxmlPatches.push(patch);
    markers.push(objectName);
    const box = {
      x: pxToIn(item.left),
      y: pxToIn(item.top),
      w: pxToIn(item.width),
      h: pxToIn(item.height),
    };
    switch (item.type) {
      case "text":
      case "shape":
        await addText(ctx, item, box, warn, patch);
        break;
      case "image": {
        const loaded = await load(item.blob, item.base64);
        if (!loaded) warn("图片读取失败，已跳过", "image-load-failed", "skipped");
        else addImageElement(ctx, item, box, loaded, warn, patch);
        break;
      }
      case "table":
        addTable(slide, item, box, warn, objectName);
        break;
      case "chart":
        patch.chart = addChart(slide, item, box, warn, objectName);
        break;
      case "math": {
        if (item.rawOoxml) {
          // 让生成库为回退图片分配新关系，避免复用源文件的 rId。
          const preview = await load(item.picBlob, item.picBase64);
          if (preview) slide.addImage({ ...box, data: preview.data, objectName });
          else
            slide.addText(item.text || item.latex, {
              ...box,
              objectName,
              align: "center",
              margin: 0,
            });
          patch.rawOoxml = {
            xml: item.rawOoxml,
            left: item.left,
            top: item.top,
            width: item.width,
            height: item.height,
            rotate: item.rotate,
            isFlipH: item.isFlipH,
            isFlipV: item.isFlipV,
          };
          break;
        }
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
      case "video":
        patch.media = await loadMedia(item, ctx.assets);
        if (patch.media)
          slide.addImage({
            ...box,
            objectName,
            ...mediaPoster(await ctx.load(item.posterBlob ?? "", ""), box),
            rotate: item.rotate,
            flipH: item.isFlipH,
            flipV: item.isFlipV,
          });
        else warn("音视频无法读取或格式不受支持，已跳过", "media-skipped", "skipped");
        break;
    }
  }
  return markers;
}

function buildFillPatch(fill: EditableSlide["fill"]) {
  if (fill?.type === "gradient") return buildGradient(fill);
  if (fill?.type === "pattern") return buildPattern(fill);
  return null;
}

async function setBackground(ctx: Context, fill: EditableSlide["fill"]) {
  const { slide, slideNumber, warn } = ctx;
  if (fill?.type === "image") {
    const loaded = await ctx.load(fill.value.blob, fill.value.base64);
    if (loaded) slide.background = { data: loaded.data };
    else warn("背景图片读取失败，已跳过", "background-image-failed", "skipped");
    return;
  }
  const gradient = buildFillPatch(fill);
  if (gradient) {
    slide.background = { color: "FFFFFF" };
    ctx.ooxmlPatches.push({ slideNumber, target: "background", gradient });
    return;
  }
  const color = solidFill(fill, warn);
  if (color && color.transparency < 100) slide.background = color;
}

async function rebuild(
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
  const ooxmlPatches: SlidePatch[] = [];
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
      assets,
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

export async function exportPptx(
  presentation: EditablePresentation,
  assets?: AssetRegistry,
  options?: PptxExportOptions,
): Promise<PptxExportResult> {
  const result = await rebuild(presentation, assets);
  const sourceWarnings = collectSourceWarnings(presentation.slides, options?.sourceReport);
  if (!sourceWarnings.length) return result;

  const seen = new Set(
    result.warnings.map((w) => `${w.slideNumber}:${w.code ?? ""}:${w.elementId ?? ""}`),
  );
  const merged = [...result.warnings];
  for (const warning of sourceWarnings) {
    const key = `${warning.slideNumber}:${warning.code ?? ""}:${warning.elementId ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(warning);
  }
  merged.sort((a, b) => a.slideNumber - b.slideNumber);
  return { ...result, warnings: merged };
}
