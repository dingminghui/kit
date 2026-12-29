import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import type { PptxElement, PptxPresentation } from "../../src/types.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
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

const files = (await readdir(samples)).filter((name) => name.endsWith(".pptx")).sort();

for (const file of files) {
  test(`样例往返导出保持页数、文本与元素数量：${file}`, async () => {
    const data = await readFile(new URL(file, samples));
    const source = await parsePptx(new Uint8Array(data).buffer);
    const assets = new AssetRegistry(source);
    let output: PptxPresentation | undefined;
    try {
      const result = await exportPptx(normalizePresentation(source), assets);
      output = await parsePptx(result.buffer);
      assert.equal(output.slides.length, source.slides.length);
      const before = leafCount(source);
      const after = leafCount(output);
      source.slideTexts.forEach((text, index) => {
        // 导出会拍平组合并跳过音视频，文本内容必须完整保留。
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
