import assert from "node:assert/strict";
import { test } from "node:test";
import type { Text } from "pptxtojson";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { PptxTextElement } from "../../src/components/slide/PptxTextElement.js";
import {
  adjustUnitlessLineHeight,
  detectNoWrapAlign,
  normalizeCssLengths,
  PPTX_SINGLE_LINE_HEIGHT,
  sanitizeHtml,
  TEXT_RENDER_SCALE,
} from "../../src/utils/sanitize.js";

test("detectNoWrapAlign 识别单向居中与右对齐，忽略左对齐与混合对齐", () => {
  assert.equal(detectNoWrapAlign('<p style="text-align: center;">居中标题</p>'), "center");
  assert.equal(detectNoWrapAlign('<p style="text-align: right;">右对齐</p>'), "flex-end");
  assert.equal(detectNoWrapAlign('<p align="end">尾部对齐</p>'), "flex-end");
  assert.equal(detectNoWrapAlign('<p style="text-align: left;">左对齐</p>'), undefined);
  assert.equal(
    detectNoWrapAlign(
      '<p style="text-align: center;">第一行</p><p style="text-align: center;">第二行</p>',
    ),
    "center",
  );
  assert.equal(
    detectNoWrapAlign(
      '<p style="text-align: center;">第一行</p><p style="text-align: right;">第二行</p>',
    ),
    undefined,
  );
  assert.equal(detectNoWrapAlign(""), undefined);
});

test("adjustUnitlessLineHeight 与 normalizeCssLengths 正确换算行距与高倍率长度", () => {
  assert.equal(adjustUnitlessLineHeight("1"), String(PPTX_SINGLE_LINE_HEIGHT));
  assert.equal(adjustUnitlessLineHeight("1.5"), "1.8");
  assert.equal(adjustUnitlessLineHeight("24pt"), "24pt");
  assert.equal(adjustUnitlessLineHeight("normal"), "normal");

  assert.equal(
    normalizeCssLengths("font-size: 9pt; line-height: 1.2; font-weight: 700;", 1),
    "font-size: 9px; line-height: 1.2; font-weight: 700;",
  );
  assert.equal(
    normalizeCssLengths(
      "font-size: 9pt; margin-top: 3pt; text-indent: -4px; line-height: 1.2; font-weight: 700; text-shadow: 1px 2px 3px #000;",
      TEXT_RENDER_SCALE,
    ),
    "font-size: 18px; margin-top: 6px; text-indent: -8px; line-height: 1.2; font-weight: 700; text-shadow: 2px 4px 6px #000;",
  );
});

test(
  "sanitizeHtml 仅在渲染选项下换算无单位行距并放大长度单位，默认模式保持原值",
  { skip: typeof DOMParser === "undefined" },
  () => {
    const input =
      '<p style="line-height: 1; margin-top: 3pt; text-indent: 6px;"><span style="font-size: 9pt; font-weight: 700; text-shadow: 1px 2px 3px #000;">正文</span></p>';

    const stored = sanitizeHtml(input, true);
    assert.match(stored, /line-height:\s*1\b/);
    assert.match(stored, /font-size:\s*9px/);
    assert.match(stored, /margin-top:\s*3px/);
    assert.match(stored, /text-indent:\s*6px/);

    const rendered = sanitizeHtml(input, true, {
      adjustLineHeight: true,
      lengthScale: TEXT_RENDER_SCALE,
    });
    assert.match(rendered, new RegExp(`line-height:\\s*${PPTX_SINGLE_LINE_HEIGHT}\\b`));
    assert.match(rendered, /font-size:\s*18px/);
    assert.match(rendered, /font-weight:\s*700/);
    assert.match(rendered, /margin-top:\s*6px/);
    assert.match(rendered, /text-indent:\s*12px/);
    assert.match(rendered, /text-shadow:\s*2px 4px 6px/);

    const fixedLineHeight = sanitizeHtml('<p style="line-height: 24pt;">固定行高</p>', true, {
      adjustLineHeight: true,
      lengthScale: TEXT_RENDER_SCALE,
    });
    assert.match(fixedLineHeight, /line-height:\s*48px/);
  },
);

test(
  "PptxTextElement 只读态启用高倍率文本画布与 wrap=none 居中溢出锚点",
  { skip: typeof document === "undefined" },
  async (t) => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const previous = Reflect.get(globalThis, "IS_REACT_ACT_ENVIRONMENT");
    Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
    t.after(async () => {
      await act(async () => root.unmount());
      host.remove();
      Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", previous);
    });

    const element: Text = {
      type: "text",
      id: "t1",
      name: "标题",
      order: 0,
      left: 0,
      top: 0,
      width: 200,
      height: 40,
      rotate: 0,
      isFlipH: false,
      isFlipV: false,
      fill: { type: "color", value: "" },
      borderColor: "",
      borderWidth: 0,
      borderType: "solid",
      borderStrokeDasharray: "0",
      isVertical: false,
      vAlign: "up",
      wrap: false,
      textInset: { l: 4, r: 4, t: 2, b: 2 },
      content:
        '<p style="text-align: center; line-height: 1;"><span style="font-size: 9pt;">超长居中单行标题</span></p>',
    };

    await act(async () => root.render(createElement(PptxTextElement, { element })));

    const textNode = host.querySelector<HTMLElement>("[data-pptx-text]");
    assert.ok(textNode);
    assert.equal(textNode.style.width, "max-content");
    assert.equal(textNode.style.minWidth, "100%");
    assert.equal(textNode.style.textWrap, "nowrap");

    const scaledLayer = textNode.parentElement;
    assert.ok(scaledLayer);
    assert.equal(scaledLayer.style.width, "200%");
    assert.equal(scaledLayer.style.height, "200%");
    assert.equal(scaledLayer.style.transform, "scale(0.5)");
    assert.equal(scaledLayer.style.alignItems, "center");
    assert.equal(scaledLayer.style.paddingLeft, "8px");
    assert.equal(scaledLayer.style.paddingTop, "4px");
    assert.match(textNode.innerHTML, /font-size:\s*18px/);
    assert.match(textNode.innerHTML, /line-height:\s*1\.2/);
  },
);
