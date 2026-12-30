import { Editor, getSchema } from "@tiptap/react";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Shape, Text } from "pptxtojson";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { PptxElementRenderer } from "../../src/components/slide/PptxElementRenderer.js";
import { imageClipPath } from "../../src/components/slide/PptxImageElement.js";
import { isValidSvgPath } from "../../src/components/slide/PptxShapeElement.js";
import {
  PptxTextElement,
  resolveLineSpaceScale,
} from "../../src/components/slide/PptxTextElement.js";
import {
  formattedContent,
  restoreEditorLineHeight,
  textOptions,
} from "../../src/utils/richText.js";
import {
  adjustUnitlessLineHeight,
  detectNoWrapAlign,
  isSafeCssGradient,
  normalizeCssLengths,
  PPTX_SINGLE_LINE_HEIGHT,
  resolveLineHeight,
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

test("仅文本自适应模式下有效的 lineSpaceReduction 会缩减行距", () => {
  assert.equal(resolveLineSpaceScale(), undefined);
  assert.equal(resolveLineSpaceScale({ type: "shape", lineSpaceReduction: 20 }), undefined);
  for (const lineSpaceReduction of [undefined, -1, 0, 100, 101, NaN, Infinity]) {
    assert.equal(resolveLineSpaceScale({ type: "text", lineSpaceReduction }), undefined);
  }
  const scale = resolveLineSpaceScale({ type: "text", fontScale: 75, lineSpaceReduction: 12.5 });
  assert.equal(scale, 0.875);
  assert.equal(resolveLineHeight("1.5", true, scale), "1.575");
  assert.equal(resolveLineHeight("", true, scale), "1.05");
  assert.equal(resolveLineHeight("24pt", true, scale), "21pt");
  assert.equal(resolveLineHeight("16px", true, scale), "14px");
  assert.equal(resolveLineHeight("120%", true, scale), "105%");
  assert.equal(resolveLineHeight("normal", true, scale), "normal");
  assert.equal(resolveLineHeight("1.5", false, scale), "1.313");
  assert.equal(resolveLineHeight("", true), "");
  assert.equal(resolveLineHeight("24pt", true, 0), "24pt");
});

test("isSafeCssGradient 与 isValidSvgPath 过滤不安全渐变与无效路径", () => {
  assert.equal(isSafeCssGradient("linear-gradient(135deg, #ff0000 0%, #0000ff 100%)"), true);
  assert.equal(isSafeCssGradient("radial-gradient(circle, #fff, #000)"), true);
  assert.equal(isSafeCssGradient("url(https://evil.example/a.png)"), false);
  assert.equal(isSafeCssGradient("linear-gradient(90deg, url(javascript:alert(1)), #000)"), false);
  assert.equal(isSafeCssGradient("linear-gradient(90deg, red, blue); color: red"), false);

  assert.equal(isValidSvgPath("M0 0L100 0"), true);
  assert.equal(isValidSvgPath("M0 NaN L100 0"), false);
  assert.equal(isValidSvgPath("M0 Infinity L100 0"), false);
  assert.equal(isValidSvgPath("   "), false);
  assert.equal(isValidSvgPath(undefined), false);

  assert.equal(imageClipPath("diamond"), "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)");
  assert.equal(imageClipPath("round1Rect"), "inset(0 round 0 16% 0 0)");
  assert.equal(imageClipPath("rect"), undefined);
  assert.equal(imageClipPath(undefined), undefined);
});

test("TipTap schema 保留上下标与扩展行内样式，restoreEditorLineHeight 无损还原行距", () => {
  const schema = getSchema(textOptions("").extensions);
  assert.ok(schema.marks.pptxSubscript);
  assert.ok(schema.marks.pptxSuperscript);
  assert.ok(schema.marks.textStyle.spec.attrs?.verticalAlign);
  assert.ok(schema.marks.textStyle.spec.attrs?.letterSpacing);
  assert.ok(schema.marks.textStyle.spec.attrs?.textShadow);
  assert.ok(schema.marks.textStyle.spec.attrs?.textGradient);
  assert.ok(schema.nodes.paragraph.spec.attrs?.rawLineHeight);

  assert.equal(
    restoreEditorLineHeight(
      '<p data-pptx-lh="1" style="margin-top: 0; line-height: 1.2;">正文</p>',
    ),
    '<p style="margin-top: 0; line-height: 1;">正文</p>',
  );
  assert.equal(
    restoreEditorLineHeight('<p style="line-height: 1.5;">原样保留</p>'),
    '<p style="line-height: 1.5;">原样保留</p>',
  );
});

test(
  "TipTap 编辑态同步百分比行距并保留上下标和字间距，写回时无损还原",
  { skip: typeof document === "undefined" },
  () => {
    const input =
      '<p style="line-height: 1;"><span style="letter-spacing: 1px;">癫痫</span><span style="vertical-align: sub; font-size: 10pt;">[1]</span><sup>[2]</sup></p>';
    const editor = new Editor(textOptions(input));
    try {
      const editingHtml = editor.getHTML();
      assert.match(editingHtml, /data-pptx-lh="1"/);
      assert.match(editingHtml, /line-height:\s*1\.2/);
      assert.match(editingHtml, /vertical-align:\s*sub/);
      assert.match(editingHtml, /letter-spacing:\s*1px/);
      assert.match(editingHtml, /<sup>\[2\]<\/sup>/);

      const saved = formattedContent(editor);
      assert.doesNotMatch(saved, /data-pptx-lh/);
      assert.match(saved, /line-height:\s*1\b/);
      assert.match(saved, /vertical-align:\s*sub/);
      assert.match(saved, /letter-spacing:\s*1px/);
      assert.match(saved, /<sup>\[2\]<\/sup>/);
    } finally {
      editor.destroy();
    }
  },
);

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
  "sanitizeHtml 渲染模式支持空段落撑高、首末段边距归零、列表标号样式提升与渐变文字",
  { skip: typeof DOMParser === "undefined" },
  () => {
    const html = [
      '<p style="margin-top: 12pt; margin-bottom: 6pt;"><span style="background: linear-gradient(90deg, #ff0000 0%, #0000ff 100%); background-clip: text; color: transparent;">渐变标题</span></p>',
      "<p></p>",
      '<ul><li><span style="font-size: 14pt; color: #ffffff;">条目一</span></li><li><span style="font-size: 14pt; color: #ffffff;">条目二</span></li></ul>',
      '<p style="margin-top: 8pt; margin-bottom: 16pt;">末段</p>',
    ].join("");

    const rendered = sanitizeHtml(html, true, {
      adjustLineHeight: true,
      lengthScale: TEXT_RENDER_SCALE,
      forRender: true,
    });
    assert.match(rendered, /background-image:\s*linear-gradient\(/i);
    assert.match(rendered, /-webkit-background-clip:\s*text/i);
    assert.match(rendered, /-webkit-text-fill-color:\s*transparent/i);
    assert.match(rendered, /min-block-size:\s*1lh/);
    assert.doesNotMatch(rendered, /<br\s*\/?>/i);
    assert.match(
      rendered,
      /<ul style="[^"]*font-size:\s*28px[^"]*color:\s*rgb\(255,\s*255,\s*255\)/i,
    );

    const doc = new DOMParser().parseFromString(rendered, "text/html");
    const children = Array.from(doc.body.children) as HTMLElement[];
    assert.equal(children[0].style.marginTop, "0px");
    assert.equal(children[0].style.marginBottom, "12px");
    assert.equal(children.at(-1)?.style.marginTop, "16px");
    assert.equal(children.at(-1)?.style.marginBottom, "0px");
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

    const autoFit = { type: "text", fontScale: 80, lineSpaceReduction: 25 } as const;
    const content = [
      '<p style="line-height: 1.5"><span style="font-size: 9pt; line-height: 1">正文</span></p>',
      '<p style="line-height: 24pt">固定行高</p>',
    ].join("");
    await act(async () =>
      root.render(createElement(PptxTextElement, { element: { ...element, autoFit, content } })),
    );
    const paragraphs = textNode.querySelectorAll("p");
    assert.equal(paragraphs[0].style.lineHeight, "1.35");
    assert.equal(paragraphs[0].style.fontSize, "18px");
    assert.equal(paragraphs[0].querySelector("span")?.style.lineHeight, "1.2");
    assert.equal(paragraphs[1].style.lineHeight, "36px");
  },
);

test(
  "翻转形状仅翻转几何图形不镜像内部文字，并设置 PowerPoint 默认描边尖角属性",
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

    const shape: Shape = {
      type: "shape",
      id: "s1",
      name: "箭头",
      order: 0,
      left: 10,
      top: 20,
      width: 120,
      height: 60,
      rotate: 15,
      isFlipH: true,
      isFlipV: false,
      fill: { type: "color", value: "#3b82f6" },
      borderColor: "#1d4ed8",
      borderWidth: 2,
      borderType: "solid",
      borderStrokeDasharray: "0",
      shapType: "rightArrow",
      vAlign: "mid",
      wrap: true,
      content: "<p>正向文字</p>",
    };

    await act(async () =>
      root.render(createElement(PptxElementRenderer, { element: shape, themeColors: [] })),
    );

    const wrapper = host.querySelector<HTMLElement>("[data-pptx-element]");
    const svg = host.querySelector<SVGSVGElement>("svg");
    const path = host.querySelector<SVGPathElement>("path");
    assert.ok(wrapper && svg && path);
    assert.equal(wrapper.style.transform, "rotate(15deg) scale(1,1)");
    assert.equal(svg.style.transform, "scale(-1,1)");
    assert.equal(path.getAttribute("stroke-linecap"), "butt");
    assert.equal(path.getAttribute("stroke-miterlimit"), "8");
  },
);
