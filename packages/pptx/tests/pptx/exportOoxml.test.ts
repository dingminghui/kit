import JSZip from "jszip";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { GradientFill } from "pptxtojson";
import type { GradientPatch } from "../../src/utils/export/ooxml.js";
import { applyOoxmlPatches, buildGradientXml } from "../../src/utils/export/ooxml.js";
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

async function patchSlide(xml: string, patches: GradientPatch[]) {
  const zip = new JSZip();
  zip.file(slidePath, xml);
  const buffer = await zip.generateAsync({ type: "arraybuffer" });
  return readSlide(await applyOoxmlPatches(buffer, patches, 1));
}

function shapePatch(markerName: string, restoreName: string): GradientPatch {
  const gradXml = buildGradientXml(gradient);
  assert.ok(gradXml);
  return { slideNumber: 1, target: "shape", markerName, restoreName, gradXml };
}

test("渐变只替换目标形状的填充，保留同名属性、边框色与转义后的对象名", async () => {
  const patch = shapePatch("__kit_grad_1", 'A & "B" <1> $&');
  const border = '<a:ln w="12700"><a:solidFill><a:srgbClr val="ABCDEF"/></a:solidFill></a:ln>';
  const fill = '<a:solidFill><a:srgbClr val="000000"/></a:solidFill>';
  const other = `<p:sp><p:cNvPr name="其他"/><p:spPr><a:gd name="__kit_grad_1"/>${fill}</p:spPr></p:sp>`;
  const target = `<p:sp useBgFill="0"><p:nvSpPr><p:cNvPr id="2" name="__kit_grad_1"/></p:nvSpPr><p:spPr>${fill}${border}</p:spPr></p:sp>`;
  const xml = await patchSlide(other + target, [patch]);
  assert.ok(xml.startsWith(other));
  const updated = xml.slice(other.length);
  assert.ok(updated.includes('name="A &amp; &quot;B&quot; &lt;1&gt; $&amp;"'));
  assert.ok(updated.includes(`<p:spPr>${patch.gradXml}${border}</p:spPr>`));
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
    assert.ok(xml.includes(`${geom}${patch.gradXml}${border}`));
    assert.doesNotMatch(xml, /__kit_grad_/);
  }
});

test("没有渐变补丁的幻灯片也补全空线条，保留已有线条", async () => {
  const filled = '<a:ln><a:solidFill><a:srgbClr val="112233"/></a:solidFill></a:ln>';
  const xml = await patchSlide(`<p:spPr><a:ln></a:ln></p:spPr><p:spPr>${filled}</p:spPr>`, []);
  assert.equal(xml, `<p:spPr><a:ln><a:noFill/></a:ln></p:spPr><p:spPr>${filled}</p:spPr>`);
});

test("空色标与全部无效的色标在形状和背景导出时均不留下占位", async () => {
  const size = { width: 864, height: 486 };
  for (const colors of [[], [{ pos: "0%", color: "invalid" }]]) {
    const fill: GradientFill = { type: "gradient", value: { ...gradient.value, colors } };
    assert.equal(buildGradientXml(fill), null);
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
