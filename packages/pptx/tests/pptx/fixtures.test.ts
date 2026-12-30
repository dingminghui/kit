import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import type { PptxElement, PptxPresentation } from "../../src/types.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { inspectPptxFeatures } from "../../src/utils/inspect.js";
import { AssetRegistry, normalizePresentation } from "../../src/utils/normalize.js";
import { parsePptx, releasePptxResources } from "../../src/utils/parse.js";

const samples = new URL("../../../storybook/public/samples/pptx/", import.meta.url);

function normalizeText(text: string) {
  return text.replace(/\s+/g, "");
}

function countLeaves(elements: PptxElement[]): number {
  return elements.reduce((sum, item) => {
    if (item.type === "group" || item.type === "diagram") return sum + countLeaves(item.elements);
    return sum + 1;
  }, 0);
}

function leafCount(doc: PptxPresentation) {
  return doc.slides.map((slide) => countLeaves([...slide.layoutElements, ...slide.elements]));
}

const showcase = "kit-pptx-feature-showcase.pptx";
const featureCodes = [
  "animation-dropped",
  "chartex-dropped",
  "layout-flattened",
  "narration-dropped",
  "smartart-flattened",
  "transition-dropped",
];

function checkShowcase(doc: PptxPresentation) {
  assert.equal(doc.slides.length, 12);
  for (const index of [6, 7])
    assert.equal(doc.slides[index].elements.filter((item) => item.type === "chart").length, 4);
  assert.ok(
    doc.slides[8].elements.some(
      (item) => item.type === "group" && item.elements.some((child) => child.type === "group"),
    ),
  );
  const formulas = doc.slides[9].elements.filter((item) => item.type === "math");
  assert.equal(formulas.length, 3);
  for (const formula of formulas) assert.match(formula.rawOoxml ?? "", /<m:oMath>/);
  assert.ok(formulas[0].picBlob);
  for (const formula of formulas.slice(1)) {
    assert.ok(formula.text);
    assert.ok(!formula.picBlob);
  }
  assert.ok(doc.slides[10].elements.some((item) => item.type === "audio" && item.blob));
  return formulas.map((item) => item.latex);
}

const files = (await readdir(samples)).filter((name) => name.endsWith(".pptx")).sort();

for (const file of files) {
  test(`样例往返导出保持页数、文本与元素数量：${file}`, async () => {
    const data = await readFile(new URL(file, samples));
    const buffer = new Uint8Array(data).buffer;
    const source = await parsePptx(buffer);
    const assets = new AssetRegistry(source);
    let output: PptxPresentation | undefined;
    try {
      const sourceReport = await inspectPptxFeatures(buffer);
      const result = await exportPptx(normalizePresentation(source), assets, { sourceReport });
      output = await parsePptx(result.buffer);
      assert.equal(output.slides.length, source.slides.length);
      if (file === showcase) {
        assert.deepEqual(sourceReport.slides[12].map((item) => item.code).sort(), featureCodes);
        assert.deepEqual(
          result.warnings
            .filter((item) => item.slideNumber === 12)
            .map((item) => item.code)
            .sort(),
          featureCodes,
        );
        assert.deepEqual(checkShowcase(output), checkShowcase(source));
        assert.ok(
          source.slides[11].elements.some(
            (item) => item.type === "diagram" && item.elements.length === 2,
          ),
        );
        assert.ok(!output.slides[11].elements.some((item) => item.type === "diagram"));
      }
      const before = leafCount(source);
      const after = leafCount(output);
      source.slideTexts.forEach((text, index) => {
        assert.equal(
          normalizeText(output!.slideTexts[index]),
          normalizeText(text),
          `第 ${index + 1} 页文本不一致`,
        );
        const skipped = result.warnings.filter(
          (item) =>
            item.slideNumber === index + 1 &&
            (item.severity === "skipped" || item.message.includes("已跳过")),
        ).length;
        assert.ok(
          after[index] + skipped >= before[index] * 0.8,
          `第 ${index + 1} 页元素数量从 ${before[index]} 降到 ${after[index]}`,
        );
      });
    } finally {
      assets.dispose();
      releasePptxResources(source);
      if (output) releasePptxResources(output);
    }
  });
}
