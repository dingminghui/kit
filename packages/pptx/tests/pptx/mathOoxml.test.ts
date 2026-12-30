import JSZip from "jszip";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PptxElement } from "../../src/types.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { blankSlide } from "../../src/utils/insert.js";
import { normalizePresentation } from "../../src/utils/normalize.js";
import { attachPreservedNativeOoxml } from "../../src/utils/ooxmlPreserve.js";

const SAMPLE_MATH_SP = `<p:sp xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><p:nvSpPr><p:cNvPr id="42" name="公式 1"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="1270000" y="1270000"/><a:ext cx="2540000" cy="635000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><mc:AlternateContent><mc:Choice Requires="a14"><a14:m><m:oMathPara><m:oMath><m:r><m:t>E=mc^2</m:t></m:r></m:oMath></m:oMathPara></a14:m></mc:Choice><mc:Fallback><p:pic><p:blipFill><a:blip r:embed="rId99"/></p:blipFill></p:pic></mc:Fallback></mc:AlternateContent></a:p></p:txBody></p:sp>`;

async function buildSlideZip(slideInnerXml: string): Promise<ArrayBuffer> {
  const zip = new JSZip();
  zip.file(
    "ppt/presentation.xml",
    '<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst></p:presentation>',
  );
  zip.file(
    "ppt/_rels/presentation.xml.rels",
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/></Relationships>',
  );
  zip.file(
    "ppt/slides/slide1.xml",
    `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree>${slideInnerXml}</p:spTree></p:cSld></p:sld>`,
  );
  return zip.generateAsync({ type: "arraybuffer" });
}

test("attachPreservedNativeOoxml 捕获公式原生 OMML 并剥离悬空 rId 回退图", async () => {
  const buffer = await buildSlideZip(SAMPLE_MATH_SP);
  const mathItem = {
    type: "math",
    id: "42",
    name: "公式 1",
    order: 0,
    left: 100,
    top: 100,
    width: 200,
    height: 50,
    rotate: 0,
    text: "E=mc^2",
    latex: "E=mc^2",
  } as unknown as PptxElement;
  const slides = [{ ...blankSlide(), elements: [mathItem] }];

  await attachPreservedNativeOoxml(buffer, slides);
  assert.ok(mathItem.rawOoxml);
  assert.match(mathItem.rawOoxml, /<a14:m>/);
  assert.match(mathItem.rawOoxml, /<m:oMath>/);
  assert.match(mathItem.rawOoxml, /E=mc\^2/);
  assert.doesNotMatch(mathItem.rawOoxml, /rId99/);
});

test("带 rawOoxml 的公式移动缩放后导出无损保留原生 OMML 且支持组合嵌套", async () => {
  const mathItem = {
    type: "math",
    id: "42",
    name: "质能方程",
    order: 0,
    left: 200,
    top: 150,
    width: 320,
    height: 90,
    rotate: 15,
    text: "E=mc^2",
    latex: "E=mc^2",
    rawOoxml: SAMPLE_MATH_SP.replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/, ""),
  } as unknown as PptxElement;
  const groupedMath = {
    type: "group",
    id: "grp-1",
    name: "公式卡片",
    order: 1,
    left: 40,
    top: 60,
    width: 300,
    height: 120,
    rotate: 0,
    elements: [
      {
        ...mathItem,
        id: "43",
        name: "组内公式",
        left: 10,
        top: 20,
        width: 180,
        height: 60,
        rotate: 0,
      },
    ],
  } as unknown as PptxElement;

  const presentation = normalizePresentation({
    size: { width: 960, height: 540 },
    themeColors: [],
    usedFonts: [],
    slideTexts: [],
    slides: [{ ...blankSlide(), elements: [mathItem, groupedMath] }],
  });

  const { buffer, warnings } = await exportPptx(presentation);
  assert.equal(
    warnings.filter((w) => w.code === "math-rasterized" || w.code === "math-skipped").length,
    0,
  );

  const zip = await JSZip.loadAsync(buffer);
  const slideXml = await zip.file("ppt/slides/slide1.xml")!.async("string");
  assert.match(slideXml, /name="质能方程"/);
  assert.match(slideXml, /x="2540000"/);
  assert.match(slideXml, /y="1905000"/);
  assert.match(slideXml, /cx="4064000"/);
  assert.match(slideXml, /cy="1143000"/);
  assert.match(slideXml, /rot="900000"/);
  assert.match(
    slideXml,
    /<a14:m><m:oMathPara><m:oMath><m:r><m:t>E=mc\^2<\/m:t><\/m:r><\/m:oMath><\/m:oMathPara><\/a14:m>/,
  );
  assert.match(slideXml, /<p:grpSp>[\s\S]*?name="组内公式"[\s\S]*?<m:oMath>[\s\S]*?<\/p:grpSp>/);
});
