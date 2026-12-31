import JSZip from "jszip";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { GradientFill } from "pptxtojson";
import type { SlidePatch } from "../../src/utils/export/ooxml.js";
import { applyOoxmlPatches, buildGradient } from "../../src/utils/export/ooxml.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { blankSlide, createShape } from "../../src/utils/insert.js";
import { normalizePresentation } from "../../src/utils/normalize.js";

const slidePath = "ppt/slides/slide1.xml";
const gradient: GradientFill = {
  type: "gradient",
  value: {
    path: "line",
    rot: 45,
    colors: [
      { pos: "0%", color: "#112233" },
      { pos: "100%", color: "#445566" },
    ],
  },
};

async function readSlide(buffer: ArrayBuffer) {
  const zip = await JSZip.loadAsync(buffer);
  return zip.file(slidePath)!.async("string");
}

async function patchSlide(xml: string, patches: SlidePatch[]) {
  const zip = new JSZip();
  const start =
    '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree>';
  const end = "</p:spTree></p:cSld></p:sld>";
  zip.file(slidePath, start + xml + end);
  const buffer = await zip.generateAsync({ type: "arraybuffer" });
  return (await readSlide(await applyOoxmlPatches(buffer, patches, 1))).slice(
    start.length,
    -end.length,
  );
}

function shapePatch(
  markerName: string,
  restoreName: string,
): Extract<SlidePatch, { target: "object" }> {
  const buildFill = buildGradient(gradient);
  assert.ok(buildFill);
  return { slideNumber: 1, target: "object", markerName, restoreName, gradient: buildFill };
}

test("渐变只替换目标形状的填充，保留同名属性、边框色与转义后的对象名", async () => {
  const patch = shapePatch("__kit_grad_1", 'A & "B" <1> $&');
  const border = '<a:ln w="12700"><a:solidFill><a:srgbClr val="ABCDEF"/></a:solidFill></a:ln>';
  const fill = '<a:solidFill><a:srgbClr val="000000"/></a:solidFill>';
  const other = `<p:sp><p:cNvPr name="其他" id="2"/><p:spPr><a:gd name="__kit_grad_1"/>${fill}</p:spPr></p:sp>`;
  const target = `<p:sp useBgFill="0"><p:nvSpPr><p:cNvPr id="2" name="__kit_grad_1"/></p:nvSpPr><p:spPr>${fill}${border}</p:spPr></p:sp>`;
  const xml = await patchSlide(other + target, [patch]);
  assert.ok(xml.startsWith(other));
  const updated = xml.slice(other.length);
  assert.ok(updated.includes('name="A &amp; &quot;B&quot; &lt;1&gt; $&amp;"'));
  assert.ok(updated.includes("<p:spPr><a:gradFill"));
  assert.ok(updated.includes(`</a:gradFill>${border}</p:spPr>`));
  assert.match(updated, /<a:gs pos="0"><a:srgbClr val="112233"/);
  assert.match(updated, /<a:gs pos="100000"><a:srgbClr val="445566"/);
  assert.match(updated, /<a:lin ang="2700000" scaled="0"\/>/);
  assert.doesNotMatch(updated, /__kit_grad_|000000/);
});

test("缺少填充时在预设或自定义几何之后插入渐变，不覆盖线条内唯一的纯色", async () => {
  const border = '<a:ln><a:solidFill><a:srgbClr val="FEDCBA"/></a:solidFill></a:ln>';
  for (const tag of ["prstGeom", "custGeom"]) {
    const patch = shapePatch("__kit_grad_2", "形状");
    const geom = `<a:${tag}><a:avLst/></a:${tag}>`;
    const xml = await patchSlide(
      `<p:sp><p:cNvPr name="__kit_grad_2"/><p:spPr>${geom}${border}</p:spPr></p:sp>`,
      [patch],
    );
    assert.ok(xml.includes(`${geom}<a:gradFill`));
    assert.ok(xml.includes(`</a:gradFill>${border}`));
    assert.doesNotMatch(xml, /__kit_grad_/);
  }
});

test("没有渐变补丁的幻灯片也补全空线条，保留已有线条", async () => {
  const filled = '<a:ln><a:solidFill><a:srgbClr val="112233"/></a:solidFill></a:ln>';
  const xml = await patchSlide(`<p:spPr><a:ln/></p:spPr><p:spPr>${filled}</p:spPr>`, []);
  assert.equal(xml, `<p:spPr><a:ln><a:noFill/></a:ln></p:spPr><p:spPr>${filled}</p:spPr>`);
});

test("含中文或东亚字体的文本 run 自动补齐 a:ea 并修正语言标记", async () => {
  const cjkRun =
    '<p:sp><p:txBody><a:p><a:r><a:rPr lang="en-US"><a:latin typeface="Microsoft YaHei"/></a:rPr><a:t>中文标题</a:t></a:r></a:p></p:txBody></p:sp>';
  const latinRun =
    '<p:sp><p:txBody><a:p><a:r><a:rPr lang="en-US"><a:latin typeface="Arial"/></a:rPr><a:t>English</a:t></a:r></a:p></p:txBody></p:sp>';
  const xml = await patchSlide(cjkRun + latinRun, []);
  assert.match(
    xml,
    /<a:rPr lang="zh-CN"><a:latin typeface="Microsoft YaHei"\/><a:ea typeface="Microsoft YaHei"\/><\/a:rPr><a:t>中文标题<\/a:t>/,
  );
  assert.match(xml, /<a:rPr lang="en-US"><a:latin typeface="Arial"\/><\/a:rPr><a:t>English<\/a:t>/);
});

test("空色标与全部无效的色标在形状和背景导出时均不留下占位", async () => {
  const size = { width: 864, height: 486 };
  for (const colors of [[], [{ pos: "0%", color: "invalid" }]]) {
    const fill: GradientFill = { type: "gradient", value: { ...gradient.value, colors } };
    assert.equal(buildGradient(fill), null);
    const shape = { ...createShape(size, "rect", "#fff"), name: "空渐变", fill };
    const slide = { ...blankSlide(), fill, elements: [shape] };
    const doc = normalizePresentation({
      size,
      slides: [slide],
      slideTexts: [""],
      themeColors: [],
      usedFonts: [],
    });
    const { buffer, warnings } = await exportPptx(doc);
    assert.deepEqual(
      warnings.map((warning) => warning.code),
      ["gradient-simplified", "gradient-simplified"],
    );
    const xml = await readSlide(buffer);
    assert.match(xml, /name="空渐变"/);
    assert.doesNotMatch(xml, /__kit_grad_|<a:gradFill|<a:solidFill|<p:bg>/);
  }
});

test("导出 foldedCorner 形状时修正 pptxgenjs 的 folderCorner 拼写为标准 OOXML 预设", async () => {
  const size = { width: 864, height: 486 };
  const shape = { ...createShape(size, "rect", "#1ba89b"), shapType: "foldedCorner", name: "折角" };
  const doc = normalizePresentation({
    size,
    slides: [{ ...blankSlide(), elements: [shape] }],
    slideTexts: [""],
    themeColors: [],
    usedFonts: [],
  });
  const { buffer } = await exportPptx(doc);
  const xml = await readSlide(buffer);
  assert.match(xml, /<a:prstGeom prst="foldedCorner"/);
  assert.doesNotMatch(xml, /prst="folderCorner"/);
});

test("图案填充按标准 OOXML a:pattFill 无损导出，无效预设时降级为纯色并告警", async () => {
  const size = { width: 864, height: 486 };
  const valid = {
    ...createShape(size, "rect", "#000"),
    name: "有效图案",
    fill: {
      type: "pattern" as const,
      value: { type: "diagCross", foregroundColor: "#007D79", backgroundColor: "#E8F4F2" },
    },
  };
  const invalid = {
    ...createShape(size, "rect", "#000"),
    name: "无效图案",
    fill: {
      type: "pattern" as const,
      value: { type: "bad-pattern!", foregroundColor: "#007D79", backgroundColor: "#E8F4F2" },
    },
  };
  const doc = normalizePresentation({
    size,
    slides: [{ ...blankSlide(), elements: [valid, invalid] }],
    slideTexts: [""],
    themeColors: [],
    usedFonts: [],
  });
  const { buffer, warnings } = await exportPptx(doc);
  const xml = await readSlide(buffer);
  assert.match(
    xml,
    /<a:pattFill prst="diagCross"><a:fgClr><a:srgbClr val="007D79"\/><\/a:fgClr><a:bgClr><a:srgbClr val="E8F4F2"\/><\/a:bgClr><\/a:pattFill>/,
  );
  assert.deepEqual(
    warnings.map((w) => w.code),
    ["pattern-simplified"],
  );
});
