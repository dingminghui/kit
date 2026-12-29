import assert from "node:assert/strict";
import { test } from "node:test";
import { createEditorRuntime } from "../../src/editor/runtime.js";
import type { PptxPresentation } from "../../src/types.js";
import {
  createTextElementFromClipboard,
  parseClipboardElements,
  serializeClipboardElements,
} from "../../src/utils/clipboard.js";
import { blankSlide } from "../../src/utils/insert.js";

const size = { width: 960, height: 540 };

function createDeck(): PptxPresentation {
  return { size, slides: [blankSlide()], slideTexts: [""], themeColors: [], usedFonts: [] };
}

test("替换图片支持 keep-box 与 keep-ratio，裁切预览支持提交与取消", () => {
  const runtime = createEditorRuntime({ initialPresentation: createDeck() });
  try {
    runtime.commands.insertImage({ url: "blob:origin", width: 400, height: 200 });
    const img = runtime.read().activeSlide?.elements[0];
    assert.ok(img && img.type === "image");
    const { left, top, width, height } = img;

    // 交互裁切：预览 -> 提交
    runtime.commands.startImageCrop(img.uid);
    assert.equal(runtime.read().cropElementId, img.uid);
    runtime.commands.previewImageCrop(img.uid, { l: 10, t: 5, r: 15, b: 20 });
    runtime.commands.finishImageCrop(true);
    assert.equal(runtime.read().cropElementId, null);
    const cropped = runtime.read().activeSlide?.elements[0];
    assert.ok(cropped && cropped.type === "image");
    assert.deepEqual(cropped.rect, { l: 10, t: 5, r: 15, b: 20 });

    // keep-box 替换图片保持位置尺寸并重置裁切
    runtime.commands.replaceImage(
      img.uid,
      { url: "blob:next", width: 100, height: 300 },
      "keep-box",
    );
    const replaced = runtime.read().activeSlide?.elements[0];
    assert.ok(replaced && replaced.type === "image");
    assert.equal(replaced.blob, "blob:next");
    assert.equal(replaced.rect, undefined);
    assert.equal(replaced.width, width);
    assert.equal(replaced.height, height);
    assert.equal(replaced.left, left);
    assert.equal(replaced.top, top);

    // keep-ratio 替换图片按比例适配原框中心
    runtime.commands.replaceImage(
      img.uid,
      { url: "blob:tall", width: 100, height: 200 },
      "keep-ratio",
    );
    const fitted = runtime.read().activeSlide?.elements[0];
    assert.ok(fitted && fitted.type === "image");
    assert.ok(Math.abs(fitted.width / fitted.height - 0.5) < 1e-6);
  } finally {
    runtime.dispose();
  }
});

test("系统剪贴板序列化/反序列化与外部纯文本转文本框", () => {
  const runtime = createEditorRuntime({ initialPresentation: createDeck() });
  try {
    runtime.commands.insertText({ content: "<p>示例文字</p>" });
    const selected = runtime.read().selectedElements;
    const { json, plainText } = serializeClipboardElements(selected);
    assert.equal(plainText, "示例文字");
    const parsed = parseClipboardElements(json);
    assert.ok(parsed && parsed.length === 1);
    assert.equal(parsed[0].left, selected[0].left + 16);
    assert.equal(parsed[0].top, selected[0].top + 16);

    const textEl = createTextElementFromClipboard(size, "第一行\n第二行");
    assert.ok(textEl && textEl.type === "text");
    assert.match(textEl.content, /第一行/);
    assert.match(textEl.content, /第二行/);
  } finally {
    runtime.dispose();
  }
});
