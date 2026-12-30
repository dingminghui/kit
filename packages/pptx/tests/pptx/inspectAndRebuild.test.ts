import JSZip from "jszip";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { createEditorRuntime } from "../../src/editor/runtime.js";
import type { PptxPresentation } from "../../src/types.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { blankSlide, createShape, createTextBox } from "../../src/utils/insert.js";
import { collectSourceWarnings, inspectPptxFeatures } from "../../src/utils/inspect.js";
import { normalizePresentation } from "../../src/utils/normalize.js";
import { parsePptx, releasePptxResources } from "../../src/utils/parse.js";

const SIZE = { width: 960, height: 540 };

async function buildBasePptx(slideCount: number) {
  const slides = Array.from({ length: slideCount }, (_, i) => ({
    ...blankSlide(),
    elements: [{ ...createTextBox(SIZE), content: `<p>第 ${i + 1} 页</p>` }],
  }));
  const doc: PptxPresentation = {
    size: SIZE,
    slides,
    slideTexts: slides.map((_, i) => `第 ${i + 1} 页`),
    themeColors: [],
    usedFonts: [],
  };
  const { buffer } = await exportPptx(normalizePresentation(doc));
  return JSZip.loadAsync(buffer);
}

test("inspectPptxFeatures 准确检测切页动画、元素动画、配音计时、ChartEx、SmartArt 与母版图形", async () => {
  const zip = await buildBasePptx(3);

  // 第 1 页：mc:AlternateContent 包裹切页动画 + 自动换片 advTm + 元素入场动画
  const slide1Path = "ppt/slides/slide1.xml";
  const slide1 = await zip.file(slide1Path)!.async("string");
  zip.file(
    slide1Path,
    slide1.replace(
      "</p:sld>",
      `<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">
        <mc:Choice Requires="p14"><p:transition advTm="4000"><p:fade/></p:transition></mc:Choice>
      </mc:AlternateContent>
      <p:timing><p:tnLst><p:par><p:cTn id="1"><p:childTnLst><p:animEffect transition="in" filter="fade"/></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing></p:sld>`,
    ),
  );

  // 第 2 页：ChartEx + SmartArt 关系
  const rels2Path = "ppt/slides/_rels/slide2.xml.rels";
  const rels2 = await zip.file(rels2Path)!.async("string");
  zip.file(
    rels2Path,
    rels2.replace(
      "</Relationships>",
      `<Relationship Id="rId90" Type="http://schemas.microsoft.com/office/2014/relationships/chartEx" Target="../charts/chartEx1.xml"/>
       <Relationship Id="rId91" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/diagramData" Target="../diagrams/data1.xml"/>
       </Relationships>`,
    ),
  );

  // 版式加入非占位符母版图形
  const layoutFiles = zip.file(/^ppt\/slideLayouts\/slideLayout\d+\.xml$/);
  assert.ok(layoutFiles.length > 0);
  const layoutXml = await layoutFiles[0].async("string");
  zip.file(
    layoutFiles[0].name,
    layoutXml.replace(
      "</p:spTree>",
      `<p:sp><p:nvSpPr><p:cNvPr id="99" name="母版装饰"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr/></p:sp></p:spTree>`,
    ),
  );

  const mutated = await zip.generateAsync({ type: "arraybuffer" });
  const report = await inspectPptxFeatures(mutated);

  assert.deepEqual(
    report.slides[1]?.map((f) => f.code),
    ["transition-dropped", "animation-dropped", "narration-dropped", "layout-flattened"],
  );
  assert.deepEqual(
    report.slides[2]?.map((f) => f.code),
    ["chartex-dropped", "smartart-flattened", "layout-flattened"],
  );
  assert.deepEqual(
    report.slides[3]?.map((f) => f.code),
    ["layout-flattened"],
  );

  const invalid = await inspectPptxFeatures(new Uint8Array([1, 2, 3, 4]).buffer);
  assert.deepEqual(invalid, { slides: {} });
});

test("删页、重排与新增页后，sourceReport 提示准确映射且导出自动合并", async () => {
  const doc: PptxPresentation = {
    size: SIZE,
    slides: [blankSlide(), blankSlide(), blankSlide()],
    slideTexts: ["", "", ""],
    themeColors: [],
    usedFonts: [],
  };
  const sourceReport = {
    slides: {
      1: [
        {
          code: "transition-dropped" as const,
          severity: "skipped" as const,
          message: "含切页动画",
        },
      ],
      2: [
        { code: "animation-dropped" as const, severity: "skipped" as const, message: "含元素动画" },
      ],
    },
  };

  const runtime = createEditorRuntime({ initialPresentation: doc, sourceReport });
  assert.deepEqual(
    runtime.read().pendingExportWarnings.map((w) => [w.slideNumber, w.code]),
    [
      [1, "transition-dropped"],
      [2, "animation-dropped"],
    ],
  );

  // 重排：把原第 1 页挪到末尾（索引 2）
  runtime.commands.reorderSlide(0, 2);
  assert.deepEqual(
    runtime.read().pendingExportWarnings.map((w) => [w.slideNumber, w.code]),
    [
      [1, "animation-dropped"],
      [3, "transition-dropped"],
    ],
  );

  // 删除原第 2 页（当前第 1 页，索引 0），对应提示应消失
  runtime.commands.deleteSlide(0);
  assert.deepEqual(
    runtime.read().pendingExportWarnings.map((w) => [w.slideNumber, w.code]),
    [[2, "transition-dropped"]],
  );

  // 新增空白页不产生源提示
  runtime.commands.addSlide(blankSlide(), 0);
  assert.deepEqual(
    runtime.read().pendingExportWarnings.map((w) => [w.slideNumber, w.code]),
    [[3, "transition-dropped"]],
  );

  const exported = await runtime.commands.exportPptx();
  assert.deepEqual(
    exported.warnings.map((w) => [w.slideNumber, w.code]),
    [[3, "transition-dropped"]],
  );
  runtime.dispose();
});

test("母版 layoutElements 全量导出时稳定保留在底层且数量不倍增", async (t) => {
  const layoutRect = {
    ...createShape(SIZE, "rect", "#e2e8f0"),
    left: 0,
    top: 0,
    width: 960,
    height: 60,
  };
  const bodyText = { ...createTextBox(SIZE), left: 80, top: 120, content: "<p>正文内容</p>" };
  const doc: PptxPresentation = {
    size: SIZE,
    slides: [{ ...blankSlide(), layoutElements: [layoutRect], elements: [bodyText] }],
    slideTexts: ["正文内容"],
    themeColors: [],
    usedFonts: [],
  };

  const firstExport = await exportPptx(normalizePresentation(doc));
  const parsedOnce = await parsePptx(firstExport.buffer);
  t.after(() => releasePptxResources(parsedOnce));
  assert.equal(parsedOnce.slides[0].elements.length, 2);
  assert.equal(parsedOnce.slides[0].elements[0].type, "shape");
  assert.equal(parsedOnce.slides[0].elements[1].type, "text");

  // 二次往返，确保数量不倍增
  const secondExport = await exportPptx(normalizePresentation(parsedOnce));
  const parsedTwice = await parsePptx(secondExport.buffer);
  t.after(() => releasePptxResources(parsedTwice));
  assert.equal(parsedTwice.slides[0].elements.length, 2);
});

test("夹具全量重建往返回归：页数、画布尺寸与元素数量稳定", async (t) => {
  const fixtures = [
    new URL("../fixtures/shapes-and-fills.pptx", import.meta.url),
    new URL("../fixtures/charts-showcase.pptx", import.meta.url),
  ];

  for (const fixtureUrl of fixtures) {
    const raw = await readFile(fixtureUrl);
    const buffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    const sourceReport = await inspectPptxFeatures(buffer);
    const original = await parsePptx(buffer);
    t.after(() => releasePptxResources(original));

    const normalized = normalizePresentation(original);
    const rebuilt = await exportPptx(normalized, undefined, { sourceReport });
    const roundTripped = await parsePptx(rebuilt.buffer);
    t.after(() => releasePptxResources(roundTripped));

    assert.equal(roundTripped.slides.length, original.slides.length, fixtureUrl.pathname);
    assert.ok(Math.abs(roundTripped.size.width - original.size.width) <= 1);
    assert.ok(Math.abs(roundTripped.size.height - original.size.height) <= 1);

    for (let i = 0; i < original.slides.length; i++) {
      const slideNumber = i + 1;
      const allBefore = [...original.slides[i].layoutElements, ...original.slides[i].elements];
      // 带图片填充且同时含文字或边框的形状在导出时会拆分为底层图片 + 上层透明载体。
      const imageFillSplits = allBefore.filter(
        (el) =>
          (el.type === "shape" || el.type === "text") &&
          el.fill?.type === "image" &&
          (Boolean(el.content?.replace(/<[^>]+>/g, "").trim()) || el.borderWidth > 0),
      ).length;
      const skippedElements = rebuilt.warnings.filter(
        (w) => w.slideNumber === slideNumber && w.severity === "skipped" && Boolean(w.elementId),
      ).length;
      const afterCount =
        roundTripped.slides[i].layoutElements.length + roundTripped.slides[i].elements.length;
      assert.equal(
        afterCount + skippedElements,
        allBefore.length + imageFillSplits,
        `${fixtureUrl.pathname} slide ${slideNumber}`,
      );
    }

    const expectedSourceWarnings = collectSourceWarnings(normalized.slides, sourceReport);
    for (const expected of expectedSourceWarnings) {
      assert.ok(
        rebuilt.warnings.some(
          (w) => w.slideNumber === expected.slideNumber && w.code === expected.code,
        ),
      );
    }
  }
});
