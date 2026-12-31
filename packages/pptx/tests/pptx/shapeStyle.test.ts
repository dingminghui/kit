import JSZip from "jszip";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Shape } from "pptxtojson";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PptxElementRenderer } from "../../src/components/slide/PptxElementRenderer.js";
import { PptxShapeElement } from "../../src/components/slide/PptxShapeElement.js";
import { createEditorRuntime } from "../../src/editor/runtime.js";
import { extractRoundRectRadiusIn } from "../../src/utils/export/svgPath.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { svgFill } from "../../src/utils/fill.js";
import { blankSlide, createShape } from "../../src/utils/insert.js";
import { normalizePresentation } from "../../src/utils/normalize.js";
import { parsePptx, releasePptxResources } from "../../src/utils/parse.js";
import { buildRoundRectPath, getRoundRectRadiusRatio } from "../../src/utils/shapeStyle.js";

const size = { width: 864, height: 486 };
const shape = createShape(size, "roundRect", "#4488cc");

test("圆角比例按短边计算，限制在 0 到 50%，空填充不回退成 SVG 黑色", () => {
  assert.equal(getRoundRectRadiusRatio(shape), 0.16667);
  for (const [ratio, expected] of [
    [-1, 0],
    [0.175, 0.175],
    [1, 0.5],
  ]) {
    const geometry = buildRoundRectPath(shape.width, shape.height, ratio);
    assert.equal(geometry.path.match(/ A /g)?.length, 4);
    assert.equal(getRoundRectRadiusRatio({ ...shape, ...geometry }), expected);
  }
  assert.deepEqual(svgFill({ type: "color", value: "" }), { type: "color", color: "none" });
});

test("非等比缩放后按较小的弧半径绘制和导出", () => {
  const element = { ...shape, width: 288, height: 72, ...buildRoundRectPath(144, 72, 0.25) };
  assert.equal(extractRoundRectRadiusIn(element), 0.25);
  const svg = renderToStaticMarkup(createElement(PptxShapeElement, { element }));
  assert.match(svg, /viewBox="0 0 288 72"/);
  assert.equal(svg.match(/ A 18 18 /g)?.length, 4);
});

test("圆角、填充和文字布局导出后仍可读取", async (t) => {
  const elements: Shape[] = [0, 0.25, 0.5].map((ratio) => ({
    ...shape,
    ...buildRoundRectPath(shape.width, shape.height, ratio),
    content: "<p>样式</p>",
    textDirection: "vert270",
    wrap: false,
    textInset: { t: 2, r: 4, b: 6, l: 8 },
    shadow: { h: 3, v: 4, blur: 6, color: "#123456" },
    fill: {
      type: "gradient",
      value: {
        path: "circle",
        rot: 0,
        colors: [
          { pos: "0%", color: "#123456" },
          { pos: "100%", color: "#abcdef" },
        ],
      },
    },
  }));
  elements[0].fill = {
    type: "pattern",
    value: { type: "diagCross", foregroundColor: "#123456", backgroundColor: "#ffffff" },
  };
  const doc = normalizePresentation({
    size,
    slides: [{ ...blankSlide(), elements }],
    slideTexts: [""],
    themeColors: [],
    usedFonts: [],
  });
  const { buffer, warnings } = await exportPptx(doc);
  assert.deepEqual(warnings, []);
  const zip = await JSZip.loadAsync(buffer);
  const xml = await zip.file("ppt/slides/slide1.xml")!.async("string");
  assert.match(xml, /<a:outerShdw/);
  assert.deepEqual(
    [...xml.matchAll(/name="adj" fmla="val (\d+)"/g)].map((m) => m[1]),
    ["0", "25000", "50000"],
  );
  const parsed = await parsePptx(buffer);
  t.after(() => releasePptxResources(parsed));
  const items = parsed.slides[0].elements;
  assert.deepEqual(
    items.map((item) => {
      assert.equal(item.type, "shape");
      assert.equal(item.wrap, false);
      assert.equal(item.textDirection, "vert270");
      assert.deepEqual(item.textInset, elements[0].textInset);
      return getRoundRectRadiusRatio(item);
    }),
    [0, 0.25, 0.5],
  );
  const [first, second] = items;
  assert.equal(first.type, "shape");
  assert.equal(first.fill.type, "pattern");
  assert.equal(first.fill.value.type, "diagCross");
  assert.equal(second.type, "shape");
  assert.equal(second.fill.type, "gradient");
  assert.equal(second.fill.value.path, "circle");
});

test("更新样式保留文字会话，圆角、阴影和图片遮罩可撤销", (t) => {
  const runtime = createEditorRuntime({
    initialPresentation: {
      size,
      slides: [blankSlide()],
      themeColors: [],
      usedFonts: [],
      slideTexts: [""],
    },
  });
  t.after(() => runtime.dispose());
  const { commands, read } = runtime;
  function render() {
    const [element] = read().selectedElements;
    return renderToStaticMarkup(createElement(PptxElementRenderer, { element, themeColors: [] }));
  }
  commands.insertShape("roundRect", { content: "<p>文字</p>" });
  const [uid] = read().selectedIds;
  commands.startTextEdit(uid);
  commands.updateElementProps(uid, {
    ...buildRoundRectPath(shape.width, shape.height, 0.25),
    shadow: { h: -3, v: 4, blur: 5, color: "#334455" },
    fill: {
      type: "pattern",
      value: { type: "wave", foregroundColor: "#112233", backgroundColor: "#ffffff" },
    },
    textDirection: "eaVert",
    wrap: false,
  });
  assert.equal(read().editingElementId, uid);
  const svg = render();
  assert.match(svg, / A 27.5 27.5 /);
  assert.match(svg, /drop-shadow\(-3px 4px 5px #334455\)/);
  assert.match(svg, /<pattern /);
  assert.match(svg, /writing-mode:vertical-rl/);
  assert.match(svg, /text-wrap:nowrap/);
  commands.updateElementProps(uid, { shadow: undefined });
  assert.doesNotMatch(render(), /drop-shadow/);
  commands.undo();
  assert.match(render(), /drop-shadow/);
  commands.undo();
  assert.doesNotMatch(render(), / A 27.5 27.5 |<pattern |drop-shadow/);
  commands.insertImage({ width: 100, height: 80, url: "blob:test" });
  const [imageId] = read().selectedIds;
  commands.updateElementProps(imageId, { geom: "ellipse" });
  assert.match(render(), /border-radius:50%/);
  commands.updateElementProps(imageId, { geom: "hexagon" });
  assert.match(render(), /clip-path:polygon/);
  assert.doesNotMatch(render(), /border-radius/);
  commands.undo();
  assert.match(render(), /border-radius:50%/);
});
