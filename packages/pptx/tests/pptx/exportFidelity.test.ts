import assert from "node:assert/strict";
import { test } from "node:test";
import PptxGenJS from "pptxgenjs";
import type { Image, Shape, Table } from "pptxtojson";
import type { PptxExportWarning, PptxPresentation } from "../../src/types.js";
import { parseImageDimensions } from "../../src/utils/export/imageSize.js";
import { resolveShapeType } from "../../src/utils/export/shapes.js";
import {
  outline,
  resolveArrowType,
  resolveDashType,
  solidFill,
} from "../../src/utils/export/styles.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { htmlToRuns } from "../../src/utils/htmlToRuns.js";
import { blankSlide, createShape, createTextBox } from "../../src/utils/insert.js";
import { normalizePresentation } from "../../src/utils/normalize.js";
import { parsePptx, releasePptxResources } from "../../src/utils/parse.js";

const SIZE = { width: 864, height: 486 };
// 1x1 透明 PNG
const PNG_1X1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aZkAAAAASUVORK5CYII=";
const SVG_DATA =
  "data:image/svg+xml;base64," +
  Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>').toString(
    "base64",
  );

function emptyDoc(): PptxPresentation {
  return { size: SIZE, slides: [blankSlide()], slideTexts: [""], themeColors: [], usedFonts: [] };
}

function makeImage(overrides: Partial<Image> = {}): Image {
  return {
    type: "image",
    id: "img-1",
    order: 1,
    left: 40,
    top: 30,
    width: 200,
    height: 120,
    ref: "",
    blob: "",
    base64: PNG_1X1,
    rotate: 0,
    isFlipH: false,
    isFlipV: false,
    geom: "rect",
    borderColor: "",
    borderWidth: 0,
    borderType: "solid",
    borderStrokeDasharray: "0",
    ...overrides,
  };
}

test("parseImageDimensions 支持 PNG、GIF、JPEG 与 WebP（VP8/VP8L/VP8X）文件头", () => {
  // PNG: 320x240
  const png = new Uint8Array(24);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  new DataView(png.buffer).setUint32(16, 320, false);
  new DataView(png.buffer).setUint32(20, 240, false);
  assert.deepEqual(parseImageDimensions(png), { width: 320, height: 240 });

  // GIF89a: 120x80
  const gif = new Uint8Array(10);
  gif.set(Buffer.from("GIF89a"), 0);
  new DataView(gif.buffer).setUint16(6, 120, true);
  new DataView(gif.buffer).setUint16(8, 80, true);
  assert.deepEqual(parseImageDimensions(gif), { width: 120, height: 80 });

  // JPEG SOF0: 640x480
  const jpeg = new Uint8Array([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x01, 0xe0, 0x02,
    0x80, 0x03, 0x01, 0x11, 0x00,
  ]);
  assert.deepEqual(parseImageDimensions(jpeg), { width: 640, height: 480 });

  // WebP VP8X: 500x300
  const webp = new Uint8Array(30);
  webp.set(Buffer.from("RIFF"), 0);
  webp.set(Buffer.from("WEBP"), 8);
  webp.set(Buffer.from("VP8X"), 12);
  const wMinus1 = 499;
  const hMinus1 = 299;
  webp[24] = wMinus1 & 0xff;
  webp[25] = (wMinus1 >> 8) & 0xff;
  webp[26] = (wMinus1 >> 16) & 0xff;
  webp[27] = hMinus1 & 0xff;
  webp[28] = (hMinus1 >> 8) & 0xff;
  webp[29] = (hMinus1 >> 16) & 0xff;
  assert.deepEqual(parseImageDimensions(webp), { width: 500, height: 300 });

  assert.equal(parseImageDimensions(new Uint8Array([1, 2, 3, 4])), undefined);
});

test("图片裁切 rect 正确导出并可回读，无法获取原图尺寸时产出 image-crop-skipped 警告", async (t) => {
  const doc = emptyDoc();
  doc.slides[0].elements = [
    makeImage({
      id: "cropped-png",
      rect: { l: 10, t: 20, r: 15, b: 25 },
    }),
    makeImage({
      id: "cropped-svg",
      order: 2,
      base64: SVG_DATA,
      rect: { l: 10, t: 10, r: 10, b: 10 },
    }),
  ];
  const result = await exportPptx(normalizePresentation(doc));
  const cropWarnings = result.warnings.filter((w) => w.code === "image-crop-skipped");
  assert.equal(cropWarnings.length, 1);
  assert.equal(cropWarnings[0].severity, "lossy");

  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  const first = parsed.slides[0].elements[0];
  assert.equal(first.type, "image");
  assert.ok(Math.abs(first.left - 40) < 1);
  assert.ok(Math.abs(first.top - 30) < 1);
  assert.ok(Math.abs(first.width - 200) < 1);
  assert.ok(Math.abs(first.height - 120) < 1);
  assert.ok(Math.abs((first.rect?.l ?? 0) - 10) < 0.5);
  assert.ok(Math.abs((first.rect?.t ?? 0) - 20) < 0.5);
  assert.ok(Math.abs((first.rect?.r ?? 0) - 15) < 0.5);
  assert.ok(Math.abs((first.rect?.b ?? 0) - 25) < 0.5);
});

test("图片形状遮罩：ellipse/roundRect 使用 rounding，其它非常规形状提示 image-mask-unsupported", async (t) => {
  const doc = emptyDoc();
  doc.slides[0].elements = [
    makeImage({ id: "img-ellipse", order: 1, geom: "ellipse" }),
    makeImage({ id: "img-round", order: 2, geom: "roundRect" }),
    makeImage({ id: "img-diamond", order: 3, geom: "diamond" }),
  ];
  const result = await exportPptx(normalizePresentation(doc));
  const maskWarnings = result.warnings.filter((w) => w.code === "image-mask-unsupported");
  assert.equal(maskWarnings.length, 1);
  assert.equal(maskWarnings[0].severity, "lossy");
  assert.match(maskWarnings[0].message, /diamond/);

  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  const [imgEllipse, imgRound] = parsed.slides[0].elements;
  assert.equal(imgEllipse.type, "image");
  assert.equal(imgEllipse.geom, "ellipse");
  assert.equal(imgRound.type, "image");
  assert.equal(imgRound.geom, "ellipse");
});

test("段落行距、段距、缩进、嵌套列表与字间距通过 htmlToRuns 正确转换且不产生多余空段", () => {
  const warnings: Array<{ message: string; code: string; severity: string }> = [];
  const warn = (message: string, code: string, severity: string) =>
    warnings.push({ message, code, severity });

  const runs = htmlToRuns(
    `<p data-pptx-lh="1.5" style="line-height: 1.8; margin-top: 12px; margin-bottom: 8pt; margin-left: 48px"><span style="letter-spacing: 2px">首段</span></p>
    <p style="line-height: 24pt; text-indent: 24px">绝对行距</p>
    <p style="margin-top:0;margin-bottom:0"><span style="background-image: linear-gradient(90deg, #ff3300, #0033ff); -webkit-background-clip: text">渐变字</span></p>
    <ul style="padding-left: 1.5em">
      <li><p style="margin-top:0;margin-bottom:0">一级</p>
        <ul>
          <li><p style="margin-top:0;margin-bottom:0">二级</p>
            <ol>
              <li><p style="margin-top:0;margin-bottom:0;margin-left:18px">三级</p></li>
            </ol>
          </li>
        </ul>
      </li>
    </ul>`,
    warn,
  );

  assert.deepEqual(
    runs.map((r) => r.text),
    ["首段", "绝对行距", "渐变字", "一级", "二级", "三级"],
  );
  assert.equal(runs[0].options?.lineSpacingMultiple, 1.5);
  assert.equal(runs[0].options?.paraSpaceBefore, 12);
  assert.equal(runs[0].options?.paraSpaceAfter, 8);
  assert.equal(runs[0].options?.indentLevel, 2);
  assert.equal(runs[0].options?.charSpacing, 2);

  assert.equal(runs[1].options?.lineSpacing, 24);
  assert.equal(runs[1].options?.lineSpacingMultiple, undefined);
  assert.equal(runs[1].options?.indentLevel, 1);

  assert.equal(runs[2].options?.color, "FF3300");
  assert.equal(runs[2].options?.paraSpaceBefore, undefined);
  assert.equal(runs[2].options?.paraSpaceAfter, undefined);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].code, "text-gradient-simplified");

  assert.equal(runs[3].options?.bullet, true);
  assert.equal(runs[3].options?.indentLevel, undefined);
  assert.equal(runs[4].options?.bullet, true);
  assert.equal(runs[4].options?.indentLevel, 1);
  assert.deepEqual(runs[5].options?.bullet, { type: "number", indent: 18 });
  assert.equal(runs[5].options?.indentLevel, 2);
});

test("形状名称映射覆盖别名与大小写差异，未知/custGeom 退化矩形并附形状名", () => {
  const shapes = new PptxGenJS().ShapeType;
  const warnings: Array<{ message: string; code: string; severity: string }> = [];
  const warn = (message: string, code: string, severity: string) =>
    warnings.push({ message, code, severity });

  assert.equal(resolveShapeType(shapes, "straightConnector1", warn), shapes.line);
  assert.equal(resolveShapeType(shapes, "oval", warn), shapes.ellipse);
  assert.equal(resolveShapeType(shapes, "cross", warn), shapes.plus);
  assert.equal(resolveShapeType(shapes, "foldedCorner", warn), shapes.folderCorner);
  assert.equal(resolveShapeType(shapes, "ROUNDED_RECTANGLE", warn), shapes.roundRect);
  assert.equal(resolveShapeType(shapes, "flowchartprocess", warn), shapes.flowChartProcess);
  assert.equal(warnings.length, 0);

  assert.equal(resolveShapeType(shapes, "custGeom", warn), shapes.rect);
  assert.equal(resolveShapeType(shapes, "unknownPoly", warn), shapes.rect);
  assert.equal(warnings.length, 2);
  assert.equal(warnings[0].code, "shape-fallback");
  assert.match(warnings[0].message, /custGeom/);
  assert.match(warnings[1].message, /unknownPoly/);
});

test("线条 dashType、箭头类型与透明度映射正确", () => {
  assert.equal(resolveDashType("dashed", "5, 5, 1, 5"), "dashDot");
  assert.equal(resolveDashType("dashed", "10, 5"), "lgDash");
  assert.equal(resolveDashType("dotted", "10, 5, 1, 5, 1, 5"), "lgDashDotDot");
  assert.equal(resolveDashType("dashed", "5, 2"), "sysDash");
  assert.equal(resolveDashType("dotted", "2, 5"), "sysDot");
  assert.equal(resolveDashType("dashed", ""), "dash");

  assert.equal(resolveArrowType("stealth"), "stealth");
  assert.equal(resolveArrowType("open"), "arrow");
  assert.equal(resolveArrowType("circle"), "oval");

  const shape = {
    ...createShape(SIZE, "rect", "#ffffff"),
    uid: "line-1",
    borderColor: "rgba(255, 0, 0, 0.5)",
    borderWidth: 2,
    borderType: "dashed" as const,
    borderStrokeDasharray: "5, 5, 1, 5",
    headEnd: { type: "stealth" as const },
    tailEnd: { type: "triangle" as const },
  };
  const line = outline(shape);
  assert.equal(line.color, "FF0000");
  assert.equal(line.transparency, 50);
  assert.equal(line.width, 2);
  assert.equal(line.dashType, "dashDot");
  assert.equal(line.beginArrowType, "stealth");
  assert.equal(line.endArrowType, "triangle");
});

test("渐变填充取中间 stop 颜色而非首色，并产出 gradient-simplified 警告", async (t) => {
  const warnings: Array<{ message: string; code: string; severity: string }> = [];
  const color = solidFill(
    {
      type: "gradient",
      value: {
        path: "line",
        rot: 90,
        colors: [
          { pos: "0%", color: "#ff0000" },
          { pos: "50%", color: "#00cc66" },
          { pos: "100%", color: "#0000ff" },
        ],
      },
    },
    (message, code, severity) => warnings.push({ message, code, severity }),
  );
  assert.equal(color?.color, "00CC66");
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].code, "gradient-simplified");
  assert.equal(warnings[0].severity, "lossy");

  const doc = emptyDoc();
  doc.slides[0].fill = {
    type: "gradient",
    value: {
      path: "line",
      rot: 0,
      colors: [
        { pos: "0%", color: "#111111" },
        { pos: "50%", color: "#22aa88" },
        { pos: "100%", color: "#eeeeee" },
      ],
    },
  };
  const exported = await exportPptx(normalizePresentation(doc));
  const parsed = await parsePptx(exported.buffer);
  t.after(() => releasePptxResources(parsed));
  assert.equal(parsed.slides[0].fill.type, "color");
  assert.equal(parsed.slides[0].fill.value.toLowerCase(), "#22aa88");
});

test("组合拍平每页仅合并一条 group-flattened 警告，并为子元素保留组合名前缀", async (t) => {
  const doc = emptyDoc();
  const child1: Shape = {
    ...createShape(SIZE, "rect", "#112233"),
    name: "卡片A",
    left: 10,
    top: 10,
    width: 80,
    height: 40,
  };
  const child2: Shape = {
    ...createShape(SIZE, "ellipse", "#445566"),
    name: "图标B",
    left: 20,
    top: 20,
    width: 60,
    height: 60,
  };
  doc.slides[0].elements = [
    {
      type: "group",
      id: "g1",
      name: "头部组合",
      order: 1,
      left: 0,
      top: 0,
      width: 200,
      height: 100,
      rotate: 0,
      isFlipH: false,
      isFlipV: false,
      elements: [child1],
    },
    {
      type: "group",
      id: "g2",
      name: "底部组合",
      order: 2,
      left: 0,
      top: 120,
      width: 200,
      height: 100,
      rotate: 0,
      isFlipH: false,
      isFlipV: false,
      elements: [child2],
    },
  ];
  const result = await exportPptx(normalizePresentation(doc));
  const groupWarnings = result.warnings.filter((w) => w.code === "group-flattened");
  assert.equal(groupWarnings.length, 1);
  assert.equal(groupWarnings[0].severity, "info");

  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  const names = parsed.slides[0].elements.map((el) => ("name" in el ? el.name : ""));
  assert.deepEqual(names, ["头部组合/卡片A", "底部组合/图标B"]);
});

test("表格保留单元格段落样式、合并单元格外边框与缺失 rowH 补齐", async (t) => {
  const doc = emptyDoc();
  const baseCell = { text: "", vAlign: "mid", borders: {} };
  const table: Table = {
    type: "table",
    id: "tbl-1",
    order: 1,
    left: 20,
    top: 20,
    width: 240,
    height: 100,
    borders: {},
    colWidths: [120, 120],
    rowHeights: [40],
    data: [
      [
        {
          ...baseCell,
          colSpan: 2,
          fontBold: true,
          fontColor: "#112233",
          text: '<p style="text-align:center"><span style="font-size:16px">合并表头</span></p>',
          borders: {
            top: { borderColor: "#ff0000", borderWidth: 2, borderType: "solid" },
            left: { borderColor: "#ff0000", borderWidth: 2, borderType: "solid" },
          },
        },
        {
          ...baseCell,
          hMerge: 1,
          borders: {
            right: { borderColor: "#00aa00", borderWidth: 2, borderType: "solid" },
          },
        },
      ],
      [
        {
          ...baseCell,
          text: '<p style="text-align:right"><span style="color:#cc0000">数据一</span></p>',
        },
        { ...baseCell, text: "<p>数据二</p>" },
      ],
    ],
  };
  doc.slides[0].elements = [table];
  const { buffer, warnings } = await exportPptx(normalizePresentation(doc));
  assert.deepEqual(warnings, []);

  const parsed = await parsePptx(buffer);
  t.after(() => releasePptxResources(parsed));
  const outTable = parsed.slides[0].elements[0];
  assert.equal(outTable.type, "table");
  assert.equal(outTable.rowHeights.length, 2);
  assert.equal(outTable.rowHeights[0], 40);
  assert.equal(outTable.rowHeights[1], 50);
  const header = outTable.data[0][0];
  assert.equal(header.colSpan, 2);
  assert.equal(header.borders.right?.borderColor.toLowerCase(), "#00aa00");
  assert.match(header.text, /font-weight:\s*bold/);
  assert.match(outTable.data[1][0].text, /#cc0000/i);
});

test("所有 warning 均包含 code 与 severity，并按 (slideNumber, code, elementId) 去重", async () => {
  const doc = emptyDoc();
  const gradientText = createTextBox(SIZE);
  gradientText.content =
    '<p><span style="background-image:linear-gradient(90deg,#f00,#00f);-webkit-background-clip:text">一</span><span style="background-image:linear-gradient(90deg,#0f0,#00f);-webkit-background-clip:text">二</span></p>';
  doc.slides[0].elements = [
    gradientText,
    {
      type: "audio",
      id: "aud-1",
      order: 2,
      left: 0,
      top: 0,
      width: 50,
      height: 50,
      ref: "",
      blob: "",
    },
    {
      type: "video",
      id: "vid-1",
      order: 3,
      left: 60,
      top: 0,
      width: 50,
      height: 50,
      ref: "",
      blob: "",
    },
    {
      type: "math",
      id: "math-1",
      order: 4,
      left: 120,
      top: 0,
      width: 80,
      height: 40,
      latex: "x^2",
      picRef: "",
      picBase64: PNG_1X1,
      picBlob: "",
    },
  ];
  const { warnings } = await exportPptx(normalizePresentation(doc));
  for (const w of warnings) {
    assert.ok(w.code && w.code.length > 0, `缺少 code: ${w.message}`);
    assert.ok(
      w.severity === "info" || w.severity === "lossy" || w.severity === "skipped",
      `无效 severity: ${String(w.severity)}`,
    );
  }
  const textGradWarnings = warnings.filter(
    (w: PptxExportWarning) => w.code === "text-gradient-simplified",
  );
  assert.equal(textGradWarnings.length, 1);
  assert.ok(warnings.some((w) => w.code === "media-skipped" && w.severity === "skipped"));
  assert.ok(warnings.some((w) => w.code === "math-rasterized" && w.severity === "info"));
});
