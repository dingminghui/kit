import JSZip from "jszip";
import assert from "node:assert/strict";
import { test } from "node:test";
import PptxGenJS from "pptxgenjs";
import type { Image, Shape, Table } from "pptxtojson";
import type { PptxExportWarning, PptxPresentation } from "../../src/types.js";
import { parseImageDimensions } from "../../src/utils/export/imageSize.js";
import { findPresetShapeType, resolveShapeType } from "../../src/utils/export/shapes.js";
import {
  outline,
  resolveArrowType,
  resolveDashType,
  solidFill,
} from "../../src/utils/export/styles.js";
import { extractRoundRectRadiusIn, svgPathToShapePoints } from "../../src/utils/export/svgPath.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { htmlToRuns } from "../../src/utils/htmlToRuns.js";
import { blankSlide, createShape, createTextBox } from "../../src/utils/insert.js";
import { AssetRegistry, normalizePresentation } from "../../src/utils/normalize.js";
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

test("图片预设几何遮罩保留形状，仅非法名称降级", async (t) => {
  const doc = emptyDoc();
  const shapes = ["ellipse", "roundRect", "diamond", "triangle", "star5", "hexagon"];
  doc.slides[0].elements = shapes.map((geom, order) => makeImage({ geom, order }));
  const result = await exportPptx(normalizePresentation(doc));
  assert.deepEqual(result.warnings, []);
  const zip = await JSZip.loadAsync(result.buffer);
  const xml = await zip.file("ppt/slides/slide1.xml")!.async("string");
  for (const geom of shapes)
    assert.ok(xml.includes(`<a:prstGeom prst="${geom}"><a:avLst/></a:prstGeom>`));
  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  assert.deepEqual(
    parsed.slides[0].elements.map((item) => item.type === "image" && item.geom),
    shapes,
  );
  doc.slides[0].elements = [makeImage({ geom: "bad-mask" })];
  const invalid = await exportPptx(normalizePresentation(doc));
  assert.deepEqual(
    invalid.warnings.map((w) => w.code),
    ["image-mask-unsupported"],
  );
});

test("音视频从注册资源、对象地址及数据地址写入，保留双关系和播放节点", async (t) => {
  const assets = new AssetRegistry();
  const doc = emptyDoc();
  const audio = assets.registerBlob(new Blob(["ID3audio"], { type: "audio/mpeg" }));
  URL.revokeObjectURL(audio.url);
  const video = URL.createObjectURL(new Blob(["webm"], { type: "video/webm" }));
  t.after(() => {
    assets.dispose();
    URL.revokeObjectURL(video);
  });
  const base = { left: 10, top: 25, width: 80, height: 30, ref: "" };
  doc.slides[0].elements = [
    { ...base, type: "audio", order: 0, id: "a", blob: audio.url },
    { ...base, type: "video", order: 1, id: "v", blob: "data:video/mp4;base64,QUJD" },
    { ...base, type: "video", order: 2, id: "w", blob: video },
  ];
  const result = await exportPptx(normalizePresentation(doc), assets);
  assert.deepEqual(result.warnings, []);
  const zip = await JSZip.loadAsync(result.buffer);
  const xml = await zip.file("ppt/slides/slide1.xml")!.async("string");
  const rels = await zip.file("ppt/slides/_rels/slide1.xml.rels")!.async("string");
  const types = await zip.file("[Content_Types].xml")!.async("string");
  for (const [i, [ext, mime, payload]] of [
    ["mp3", "audio/mpeg", "ID3audio"],
    ["mp4", "video/mp4", "ABC"],
    ["webm", "video/webm", "webm"],
  ].entries()) {
    const filename = `media_kit_${i + 1}.${ext}`;
    assert.equal(await zip.file("ppt/media/" + filename)!.async("string"), payload);
    assert.equal(rels.split(filename).length, 3);
    assert.ok(types.includes(mime));
  }
  assert.match(rels, /relationships\/audio"/);
  assert.match(rels, /relationships\/video"/);
  assert.equal(rels.match(/relationships\/media"/g)?.length, 3);
  assert.equal(xml.match(/<p:pic>/g)?.length, 3);
  assert.match(xml, /<a:audioFile r:link=/);
  assert.match(xml, /<a:videoFile r:link=/);
  assert.equal(xml.match(/<p14:media/g)?.length, 3);
  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  assert.deepEqual(
    parsed.slides[0].elements.map((item) => item.type),
    ["audio", "video", "video"],
  );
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

test("预设形状查找保留别名，排除自定义和未知形状", () => {
  const shapes = new PptxGenJS().ShapeType;
  assert.equal(findPresetShapeType(shapes, " ROUND-RECTANGLE "), shapes.roundRect);
  assert.equal(findPresetShapeType(shapes, "blockArc"), shapes.blockArc);
  for (const name of ["", "custom", "custGeom", "CUST_GEOM", "unknownPoly"]) {
    assert.equal(findPresetShapeType(shapes, name), undefined);
  }
});

test("形状按路径与预设优先级导出，全部失败时只警告一次", async () => {
  const doc = emptyDoc();
  const path = "M0 0 L20 0 L0 10 Z";
  const shape = createShape(SIZE, "rect", "#ffffff");
  doc.slides[0].elements = [
    ...["custom", "custGeom", "blockArc", "unknownPoly", "oval"].map((shapType) => ({
      ...shape,
      shapType,
      path,
    })),
    { ...shape, shapType: "blockArc", path: "M0 0 L" },
    { ...shape, shapType: "unknownPoly", path: "M0 0 L" },
  ];
  const { buffer, warnings } = await exportPptx(normalizePresentation(doc));
  assert.deepEqual(
    warnings.map((warning) => warning.code),
    ["shape-fallback"],
  );
  assert.match(warnings[0].message, /unknownPoly/);
  const zip = await JSZip.loadAsync(buffer);
  const xml = await zip.file("ppt/slides/slide1.xml")!.async("string");
  const geometries = [...xml.matchAll(/<a:(custGeom|prstGeom prst="([^"]+)")/g)];
  assert.deepEqual(
    geometries.map((match) => match[2] ?? match[1]),
    ["custGeom", "custGeom", "custGeom", "custGeom", "ellipse", "blockArc", "rect"],
  );
});

test("相对直线命令支持隐式连线、闭合复位与非零视口的独立缩放", () => {
  const points = svgPathToShapePoints("m10 20 5 10 l5 10 h-5 v-10 z m10 0", 144, 72, {
    x: 10,
    y: 20,
    width: 10,
    height: 20,
  });
  assert.deepEqual(points, [
    { x: 0, y: 0, moveTo: true },
    { x: 1, y: 0.5 },
    { x: 2, y: 1 },
    { x: 1, y: 1 },
    { x: 1, y: 0.5 },
    { close: true },
    { x: 2, y: 0, moveTo: true },
  ]);
});

test("相对 c/s/q/t 与绝对 C/S/Q/T 的反射控制点一致", () => {
  const relative = "m72 72 c72 0 72 72 144 72 s72 72 144 0 q72 -72 144 0 t144 0";
  const absolute = "M72 72 C144 72 144 144 216 144 S288 216 360 144 Q432 72 504 144 T648 144";
  for (const path of [relative, absolute]) {
    assert.deepEqual(svgPathToShapePoints(path, 720, 720), [
      { x: 1, y: 1, moveTo: true },
      { x: 3, y: 2, curve: { type: "cubic", x1: 2, y1: 1, x2: 2, y2: 2 } },
      { x: 5, y: 2, curve: { type: "cubic", x1: 4, y1: 2, x2: 4, y2: 3 } },
      { x: 7, y: 2, curve: { type: "quadratic", x1: 6, y1: 1 } },
      { x: 9, y: 2, curve: { type: "quadratic", x1: 8, y1: 3 } },
    ]);
  }
});

test("切换曲线类型或经过直线后不再反射旧控制点", () => {
  const points = svgPathToShapePoints(
    "M0 0 Q72 72 144 0 S216 72 288 0 T360 72 H432 V144 T504 0",
    720,
    720,
  );
  assert.deepEqual(points?.[2], {
    x: 4,
    y: 0,
    curve: { type: "cubic", x1: 2, y1: 0, x2: 3, y2: 1 },
  });
  assert.deepEqual(points?.[3], { x: 5, y: 1, curve: { type: "quadratic", x1: 4, y1: 0 } });
  assert.deepEqual(points?.at(-1), { x: 7, y: 0, curve: { type: "quadratic", x1: 6, y1: 2 } });
});

test("圆弧 A/a 沿指定方向采样，零半径退化为直线", () => {
  const points = svgPathToShapePoints("M72 0 A72 72 0 0 1 216 0", 288, 144);
  assert.deepEqual(points, svgPathToShapePoints("m72 0 a72 72 0 0 1 144 0", 288, 144));
  assert.ok(points && points.length > 2);
  const middle = points[Math.floor(points.length / 2)];
  assert.ok("x" in middle && Math.abs(Number(middle.x) - 2) < 1e-9);
  assert.equal(middle.y, -1);
  const end = points.at(-1);
  assert.ok(end && "x" in end && Math.abs(Number(end.y)) < 1e-9);
  assert.equal(end.x, 3);
  assert.deepEqual(svgPathToShapePoints("M0 0 a0 72 0 0 1 72 72", 72, 72)?.at(-1), { x: 1, y: 1 });
});

test("无效路径、非有限数值或参数残缺时整条路径返回 null", () => {
  for (const path of [
    "",
    "M0 0",
    "L0 0 L1 1",
    "M0 0 LNaN 1",
    "M0 0 L1 1 Infinity",
    "M0 0 L1 1 1e999 2",
    "M0 0 L1 1 X3 4",
    "M0 0 L1 1 2",
    "M0 0 A1 1 0 2 0 1 1",
  ]) {
    assert.equal(svgPathToShapePoints(path, 72, 72), null, path);
  }
  assert.equal(svgPathToShapePoints("M0 0 L1 1", NaN, 72), null);
});

test("圆角矩形按视口缩放半径并限制在短边的一半以内", () => {
  const shape = {
    ...createShape(SIZE, "rect", "#fff"),
    shapType: "roundRect",
    width: 144,
    height: 72,
    pathViewBox: { x: 0, y: 0, width: 72, height: 72 },
    path: "M0 18 A12 18 0 0 1 12 0",
  };
  assert.equal(extractRoundRectRadiusIn(shape), 0.25);
  assert.equal(extractRoundRectRadiusIn({ ...shape, path: "M0 0 a90,90 0 0 1 90 90" }), 0.5);
  assert.equal(extractRoundRectRadiusIn({ ...shape, shapType: "rect" }), undefined);
  assert.equal(extractRoundRectRadiusIn({ ...shape, path: "M0 0 L1 1" }), undefined);
  assert.equal(extractRoundRectRadiusIn({ ...shape, path: "M0 0 A0 1 0 0 1 1 1" }), undefined);
});

test("图片填充在无文字和边框时直接保留阴影，叠加文字时只生成一次阴影", async () => {
  const doc = emptyDoc();
  const shape: Shape = {
    ...createShape(SIZE, "rect", "#fff"),
    fill: { type: "image", value: { blob: "", ref: "", base64: PNG_1X1, opacity: 1 } },
    shadow: { h: 3, v: 4, blur: 5, color: "#123456" },
  };
  doc.slides[0].elements = [shape, { ...shape, content: "<p>文字</p>" }];
  const { buffer } = await exportPptx(normalizePresentation(doc));
  const zip = await JSZip.loadAsync(buffer);
  const xml = await zip.file("ppt/slides/slide1.xml")!.async("string");
  const pictures = xml.match(/<p:pic>[\s\S]*?<\/p:pic>/g) ?? [];
  assert.equal(pictures.length, 2);
  assert.match(pictures[0], /<a:outerShdw[^>]*><a:srgbClr val="123456"/);
  assert.doesNotMatch(pictures[1], /<a:outerShdw/);
  assert.equal(xml.match(/<a:outerShdw/g)?.length, 2);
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
  assert.ok(line);
  assert.equal(line.color, "FF0000");
  assert.equal(line.transparency, 50);
  assert.equal(line.width, 2);
  assert.equal(line.dashType, "dashDot");
  assert.equal(line.beginArrowType, "stealth");
  assert.equal(line.endArrowType, "triangle");
});

test("渐变填充通过 OOXML 后处理原生保留（含色标与透明度），不再退化为纯色", async (t) => {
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
      rot: 45,
      colors: [
        { pos: "0%", color: "#11111100" },
        { pos: "50%", color: "#22aa88" },
        { pos: "100%", color: "#eeeeee" },
      ],
    },
  };
  const gradShape: Shape = {
    ...createShape(SIZE, "ellipse", "#ffffff"),
    name: 'A & "B" <1>',
    borderWidth: 2,
    borderColor: "#abcdef",
    fill: {
      type: "gradient",
      value: {
        path: "line",
        rot: 90,
        colors: [
          { pos: "0%", color: "#ff890000" },
          { pos: "100%", color: "#ff8900" },
        ],
      },
    },
  };
  doc.slides[0].elements = [gradShape];
  const exported = await exportPptx(normalizePresentation(doc));
  assert.equal(exported.warnings.filter((w) => w.code === "gradient-simplified").length, 0);
  const zip = await JSZip.loadAsync(exported.buffer);
  const xml = await zip.file("ppt/slides/slide1.xml")!.async("string");
  assert.match(xml, /<p:cNvPr\b[^>]* name="A &amp; &quot;B&quot; &lt;1&gt;"/);
  assert.doesNotMatch(xml, /__kit_grad_/);
  const parsed = await parsePptx(exported.buffer);
  t.after(() => releasePptxResources(parsed));
  assert.equal(parsed.slides[0].fill.type, "gradient");
  assert.equal(parsed.slides[0].fill.value.colors.length, 3);
  const parsedShape = parsed.slides[0].elements[0];
  assert.equal(parsedShape.type, "shape");
  assert.equal(parsedShape.borderColor.toLowerCase(), "#abcdef");
  assert.equal(parsedShape.fill?.type, "gradient");
  assert.equal(parsedShape.fill.value.colors.length, 2);
});

test("自定义 SVG 路径形状与形状图片填充均可无损导出并往返还原", async (t) => {
  const doc = emptyDoc();
  const customShape: Shape = {
    ...createShape(SIZE, "rect", "#00b2a9"),
    shapType: "custom",
    left: 40,
    top: 40,
    width: 160,
    height: 120,
    path: "M 0,0 L 160,0 C 160,60 100,120 0,120 Z",
    pathViewBox: { x: 0, y: 0, width: 160, height: 120 },
    content: "<p>自定义图形</p>",
  };
  const imageFillShape: Shape = {
    ...createShape(SIZE, "rect", "#ffffff"),
    left: 220,
    top: 40,
    width: 200,
    height: 120,
    fill: { type: "image", value: { blob: "", ref: "", base64: PNG_1X1, opacity: 1 } },
    content: "",
  };
  doc.slides[0].elements = [customShape, imageFillShape];
  const exported = await exportPptx(normalizePresentation(doc));
  assert.equal(
    exported.warnings.filter(
      (w) => w.code === "shape-fallback" || w.code === "shape-image-fill-skipped",
    ).length,
    0,
  );
  const parsed = await parsePptx(exported.buffer);
  t.after(() => releasePptxResources(parsed));
  const [outShape, outImg] = parsed.slides[0].elements;
  assert.equal(outShape.type, "shape");
  assert.equal(outShape.shapType, "custom");
  assert.match(outShape.content, /自定义图形/);
  assert.equal(outImg.type, "image");
});

test("原生组合与嵌套组合保留局部坐标、顺序和翻转旋转", async (t) => {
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
      elements: [
        {
          type: "group",
          id: "g3",
          name: "内层",
          order: 0,
          left: 17,
          top: 8,
          width: 120,
          height: 80,
          rotate: 30,
          isFlipH: true,
          isFlipV: false,
          elements: [child2],
        },
        { ...child1, order: 1 },
      ],
    },
  ];
  const result = await exportPptx(normalizePresentation(doc));
  const groupWarnings = result.warnings.filter((w) => w.code === "group-flattened");
  assert.deepEqual(groupWarnings, []);
  const zip = await JSZip.loadAsync(result.buffer);
  const xml = await zip.file("ppt/slides/slide1.xml")!.async("string");
  assert.equal(xml.match(/<p:grpSp>/g)?.length, 3);
  assert.doesNotMatch(xml, /__kit_/);
  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  const [first, second] = parsed.slides[0].elements;
  assert.equal(first.type, "group");
  assert.equal(first.elements[0].left, 10);
  assert.equal(second.type, "group");
  assert.equal(second.top, 120);
  const [inner, last] = [...second.elements].sort((a, b) => a.order - b.order);
  assert.equal(inner.type, "group");
  assert.equal(inner.left, 17);
  assert.equal(inner.top, 8);
  assert.equal(inner.rotate, 30);
  assert.equal(inner.isFlipH, true);
  assert.equal(inner.elements[0].left, 20);
  assert.equal(inner.elements[0].top, 20);
  assert.equal(last.type, "shape");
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

test("气泡图保留坐标与大小，柱线组合图保留分组，混合回写迁移工作簿", async (t) => {
  const doc = emptyDoc();
  const base = {
    type: "chart" as const,
    top: 20,
    left: 20,
    width: 240,
    height: 180,
    colors: ["#112233"],
  };
  const group = {
    colors: base.colors,
    axisIds: ["1", "2"],
    data: [
      {
        key: "销售",
        values: [
          { x: "0", y: 10 },
          { x: "1", y: 20 },
        ],
        xlabels: { "0": "甲", "1": "乙" },
      },
    ],
  };
  const values = [
    { x: 1, y: 2, size: 8 },
    { x: 2, y: 5, size: 12 },
  ];
  doc.slides[0].elements = [
    { ...base, id: "bubble", order: 0, chartType: "bubbleChart", data: [{ key: "气泡", values }] },
    {
      ...base,
      id: "combo",
      order: 1,
      chartType: "comboChart",
      groups: [
        { ...group, chartType: "barChart", barDir: "col", seriesIndices: [0] },
        {
          ...group,
          chartType: "lineChart",
          seriesIndices: [1],
          data: [{ ...group.data[0], key: "趋势" }],
        },
      ],
    },
  ];
  const source = await exportPptx(normalizePresentation(doc));
  assert.deepEqual(source.warnings, []);
  doc.slides.push({ ...doc.slides[0] });
  const input = normalizePresentation(doc);
  const result = await exportPptx(input, undefined, {
    sourceBuffer: source.buffer,
    preservedSlideIds: new Set([input.slides[0].slideId]),
  });
  assert.equal(result.mode, "hybrid");
  assert.deepEqual(result.warnings, []);
  const zip = await JSZip.loadAsync(result.buffer);
  assert.equal(zip.file(/^ppt\/embeddings\/.*\.xlsx$/).length, 4);
  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  assert.equal(parsed.slides.length, 2);
  for (const slide of parsed.slides) {
    const [bubble, combo] = slide.elements;
    assert.ok(bubble.type === "chart" && bubble.chartType === "bubbleChart");
    assert.deepEqual(bubble.data[0].values, values);
    assert.ok(combo.type === "chart" && combo.chartType === "comboChart");
    assert.deepEqual(
      combo.groups.map((group) => group.chartType),
      ["barChart", "lineChart"],
    );
    assert.equal(combo.groups[1].data[0].key, "趋势");
    assert.equal(combo.left, 20);
  }
});
