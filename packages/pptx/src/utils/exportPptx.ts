import type PptxGenJS from "pptxgenjs";
import type {
  EditableElement,
  EditablePresentation,
  PptxExportResult,
  PptxExportWarning,
  TextElement,
} from "../types.js";
import { addChart, addTable } from "./export/data.js";
import { imageLoader } from "./export/media.js";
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
  warn: (message: string, item?: EditableElement) => void;
}

function shapeName(shapes: Context["shapes"], name: string, warn: Warn) {
  if (name === "straightConnector1") return shapes.line;
  if (Object.hasOwn(shapes, name) && name !== "custGeom")
    return shapes[name as keyof typeof shapes];
  warn("自定义形状已替换为矩形");
  return shapes.rect;
}

function addText(ctx: Context, item: TextElement, box: PptxGenJS.PositionProps, warn: Warn) {
  const { textInset: m } = item;
  const shape = item.type === "shape" ? shapeName(ctx.shapes, item.shapType, warn) : undefined;
  const options: PptxGenJS.TextPropsOptions = {
    ...box,
    shape,
    objectName: item.name,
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
  const runs = htmlToRuns(item.content || "");
  if (shape && !runs.length) ctx.slide.addShape(shape, options);
  else ctx.slide.addText(runs, options);
}

async function addElements(ctx: Context, items: EditableElement[]) {
  const { slide, load } = ctx;
  for (const item of [...items].sort((a, b) => a.order - b.order)) {
    const warn = (message: string) => ctx.warn(message, item);
    const { left: x, top: y } = item;
    const box = { x: pxToIn(x), y: pxToIn(y), w: pxToIn(item.width), h: pxToIn(item.height) };
    switch (item.type) {
      case "group":
      case "diagram":
        if (item.type === "diagram" && !item.elements.length)
          warn("图示缺少可导出的子元素，已跳过");
        else await addElements(ctx, expandGroup(item));
        break;
      case "text":
      case "shape":
        addText(ctx, item, box, warn);
        break;
      case "image": {
        const data = await load(item.blob, item.base64);
        if (!data) warn("图片读取失败，已跳过");
        else
          slide.addImage({
            ...box,
            data,
            rotate: item.rotate,
            flipH: item.isFlipH,
            flipV: item.isFlipV,
            transparency: 100 * (1 - (item.opacity ?? 1)),
          });
        break;
      }
      case "table":
        addTable(slide, item, box, warn);
        break;
      case "chart":
        addChart(slide, item, box, warn);
        break;
      case "math": {
        const data = await load(item.picBlob, item.picBase64);
        if (data) {
          slide.addImage({ ...box, data });
          warn("公式已转换为图片");
        } else warn("公式缺少可用图片，已跳过");
        break;
      }
      case "audio":
        warn("暂不支持导出音频，已跳过");
        break;
      case "video":
        warn("暂不支持导出视频，已跳过");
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
  for (const [index, source] of slides.entries()) {
    const slide = pptx.addSlide();
    function warn(message: string, item?: EditableElement) {
      warnings.push({
        slideNumber: index + 1,
        elementId: item?.uid,
        elementType: item?.type,
        message,
      });
    }
    const { fill } = source;
    if (fill?.type === "image") {
      const data = await load(fill.value.blob, fill.value.base64);
      if (data) slide.background = { data };
      else warn("背景图片读取失败，已跳过");
    } else {
      const color = solidFill(fill, warn);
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
