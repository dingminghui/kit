import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import type { Table } from "pptxtojson";
import type { EditorCommand, PptxPresentation } from "../../src/types.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { createEditorState, reduceEditor } from "../../src/utils/history.js";
import { htmlToRuns, normalizeColor } from "../../src/utils/htmlToRuns.js";
import { blankSlide, createImage, createShape, createTextBox } from "../../src/utils/insert.js";
import { AssetRegistry, normalizePresentation } from "../../src/utils/normalize.js";
import { parsePptx, releasePptxResources } from "../../src/utils/parse.js";

const size = { width: 864, height: 486 };
function empty(): PptxPresentation {
  return { size, slides: [blankSlide()], slideTexts: [""], themeColors: [], usedFonts: [] };
}
async function sample(name: string) {
  const data = await readFile(new URL("../fixtures/" + name + ".pptx", import.meta.url));
  return parsePptx(new Uint8Array(data).buffer);
}

test("段落、嵌套样式、颜色、上下标与链接转换为富文本片段", () => {
  const runs =
    htmlToRuns(`<p style="text-align:center"><strong><em>标题</em></strong><u><s>删除</s></u></p>
    <div style="text-align:right"><span style="font-size:18px;font-family:'宋体', serif;color:#abc;background-color:rgb(128,20,0)">样式</span><br><a href="https://example.org/a?b=1&amp;c=2">链接</a></div>
    <p style="text-align:justify"><sub>下</sub><sup>上</sup></p>
    <p style="text-align:left;font-size:12pt;font-weight:700;font-style:italic;text-decoration:underline line-through;color:rgba(1,2,255,.4)">末尾</p>`);
  assert.deepEqual(
    runs.map((run) => run.text),
    ["标题", "删除", "样式", "链接", "下", "上", "末尾"],
  );
  const [a, b, c, d, e, f, g] = runs.map((run) => run.options!);
  assert.deepEqual(a, { bold: true, italic: true, align: "center" });
  assert.equal(b.breakLine, true);
  assert.equal(b.underline?.style, "sng");
  assert.equal(b.strike, true);
  assert.deepEqual(c, {
    align: "right",
    fontSize: 18,
    fontFace: "宋体",
    color: "AABBCC",
    transparency: 0,
    highlight: "801400",
    breakLine: true,
  });
  assert.equal(d.hyperlink?.url, "https://example.org/a?b=1&c=2");
  assert.equal(e.subscript, true);
  assert.equal(e.align, "justify");
  assert.equal(f.superscript, true);
  assert.deepEqual(g, {
    align: "left",
    fontSize: 12,
    bold: true,
    italic: true,
    underline: { style: "sng" },
    strike: true,
    color: "0102FF",
    transparency: 60,
    breakLine: true,
  });
  assert.equal(normalizeColor("#bB00ff")?.color, "BB00FF");
  assert.equal(normalizeColor("transparent")?.transparency, 100);
});

test("每个列表项只有一个项目符号，忽略脚本和危险链接", () => {
  const runs = htmlToRuns(
    '<ol><li><p>一<b>二</b></p></li><li>三</li></ol><ul><li>四</li></ul><script>隐藏</script><a href="javascript:void(0)">五</a>',
  );
  assert.deepEqual(
    runs.map((r) => r.text),
    ["一", "二", "三", "四", "五"],
  );
  assert.deepEqual(
    runs.map((r) => r.options?.bullet),
    [{ type: "number" }, undefined, { type: "number" }, true, undefined],
  );
  assert.equal(runs[1].options?.breakLine, true);
  assert.equal(runs[4].options?.hyperlink, undefined);
});

test("真实文稿新增页、插入元素、修改富文本和背景，导出后重新解析", async (t) => {
  const initial = await sample("shapes-and-fills");
  t.after(() => releasePptxResources(initial));
  let state = createEditorState(initial);
  function commit(command: EditorCommand) {
    state = reduceEditor(state, { type: "commit", command });
  }
  commit({ type: "ADD_SLIDE", slide: blankSlide() });
  const { slideId } = state.presentation.slides.at(-1)!;
  const shape = createShape(initial.size, "ellipse", "#1256ab");
  shape.content = "<p>形状文字</p>";
  commit({ type: "INSERT_ELEMENTS", slideId, elements: [createTextBox(initial.size), shape] });
  const uid = state.presentation.slides.at(-1)!.elements[0].uid;
  commit({
    type: "UPDATE_ELEMENT_PROPS",
    slideId,
    uid,
    props: { content: '<p style="text-align:right"><b>修改后</b>的文本</p><p>第二段</p>' },
  });
  commit({ type: "UPDATE_SLIDE_FILL", slideId, fill: { type: "color", value: "#abc" } });
  const result = await exportPptx(state.presentation);
  assert.equal(
    result.blob.type,
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  );
  assert.deepEqual(await result.blob.arrayBuffer(), result.buffer);
  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  assert.equal(parsed.slides.length, initial.slides.length + 1);
  assert.deepEqual(parsed.size, initial.size);
  assert.equal(parsed.slideTexts[0], initial.slideTexts[0]);
  // 原文稿第 1 页渐变填充应通过 OOXML 后处理原生保留，不再退化为纯色。
  assert.ok(
    parsed.slides[0].elements.some(
      (item) => (item.type === "shape" || item.type === "text") && item.fill?.type === "gradient",
    ),
  );
  const slide = parsed.slides.at(-1)!;
  assert.match(parsed.slideTexts.at(-1)!, /修改后的文本\n第二段/);
  assert.ok(slide.fill.type === "color" && slide.fill.value.toLowerCase() === "#aabbcc");
  const [text, ellipse] = slide.elements;
  assert.equal(text.type, "text");
  assert.match(text.content, /font-weight: ?bold/);
  assert.equal(ellipse.type, "shape");
  assert.equal(ellipse.shapType, "ellipse");
  assert.match(ellipse.content, /形状文字/);
  assert.equal(ellipse.left, shape.left);
});

test("导出注册图片、图片背景和合并表格，保留尺寸、文字与合并信息", async (t) => {
  const assets = new AssetRegistry();
  t.after(() => assets.dispose());
  const base64 =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aZkAAAAASUVORK5CYII=";
  const { url } = assets.registerBlob(await (await fetch(base64)).blob());
  URL.revokeObjectURL(url);
  const doc = empty();
  const cell = { text: "", vAlign: "mid", borders: {} };
  const table: Table = {
    type: "table",
    order: 2,
    id: "table",
    left: 20,
    top: 20,
    width: 200,
    height: 100,
    borders: {},
    rowHeights: [40, 60],
    colWidths: [100, 100],
    data: [
      [
        {
          ...cell,
          colSpan: 2,
          text: '<p style="text-align:center">合并标题</p>',
          fillColor: "#abcdef",
        },
        { ...cell, hMerge: 1, text: "占位" },
      ],
      [
        { ...cell, text: "左" },
        { ...cell, text: "右" },
      ],
    ],
  };
  doc.slides[0].elements = [table, createImage(size, { url, width: 30, height: 30 })];
  doc.slides[0].fill = { type: "image", value: { blob: "", ref: "", base64, opacity: 1 } };
  const { warnings, buffer } = await exportPptx(normalizePresentation(doc), assets);
  assert.deepEqual(warnings, []);
  const parsed = await parsePptx(buffer);
  t.after(() => releasePptxResources(parsed));
  assert.deepEqual(parsed.size, size);
  const [image, grid] = parsed.slides[0].elements;
  assert.equal(image.type, "image");
  assert.equal(parsed.slides[0].fill.type, "image");
  assert.equal(grid.type, "table");
  assert.deepEqual(grid.colWidths, [100, 100]);
  assert.deepEqual(grid.rowHeights, [40, 60]);
  assert.equal(grid.data[0][0].colSpan, 2);
  assert.match(parsed.slideTexts[0], /合并标题\n左\n右/);
  assert.doesNotMatch(parsed.slideTexts[0], /占位/);
});

test("异步导出完成时只标记快照版本，撤销后回到已保存状态", () => {
  const initial = createEditorState(empty());
  const command: EditorCommand = { type: "ADD_SLIDE", slide: blankSlide() };
  const snapshot = reduceEditor(initial, { type: "commit", command });
  const edited = reduceEditor(snapshot, { type: "commit", command });
  const saved = reduceEditor(edited, { type: "save", version: snapshot.version });
  assert.notEqual(saved.savedVersion, saved.version);
  assert.equal(reduceEditor(saved, { type: "undo" }).version, saved.savedVersion);
});

test("图表系列和散点坐标可回读，不支持的图表有定位提示", async (t) => {
  const doc = await sample("charts-showcase");
  t.after(() => releasePptxResources(doc));
  const { buffer, warnings } = await exportPptx(normalizePresentation(doc));
  const parsed = await parsePptx(buffer);
  t.after(() => releasePptxResources(parsed));
  assert.ok(
    warnings.some((item) => item.elementType === "chart" && item.elementId && item.slideNumber > 0),
  );
  for (const type of ["barChart", "lineChart", "pieChart", "areaChart", "scatterChart"]) {
    function series(presentation: PptxPresentation) {
      const chart = presentation.slides
        .flatMap((slide) => slide.elements)
        .find((item) => item.type === "chart" && item.chartType === type);
      assert.ok(chart?.type === "chart" && "data" in chart);
      return chart.data.map(({ key, values }) => ({ key, values }));
    }
    assert.deepEqual(series(parsed), series(doc));
  }
});

test("母版与组合按层级导出，图示叠加偏移，自定义路径保留文字并提示", async (t) => {
  const doc = empty();
  const slide = doc.slides[0];
  slide.fill = {
    type: "pattern",
    value: { type: "wave", foregroundColor: "#123456", backgroundColor: "#fff" },
  };
  slide.layoutElements = [createShape(size, "triangle", "#abc")];
  const shape = {
    ...createShape(size, "rect", "#fff"),
    shapType: "custom",
    left: 4,
    top: 5,
    content: "保留文字",
  };
  const rect = { left: 10, top: 20, width: 300, height: 200, order: 0 };
  slide.elements = [
    {
      ...rect,
      type: "group",
      id: "group",
      isFlipH: false,
      isFlipV: false,
      rotate: 0,
      elements: [{ ...rect, id: "diagram", type: "diagram", elements: [shape], textList: [] }],
    },
  ];
  const { buffer, warnings } = await exportPptx(normalizePresentation(doc));
  assert.equal(warnings.length, 2);
  assert.equal(warnings[0].code, "group-flattened");
  assert.equal(warnings[1].code, "shape-fallback");
  assert.equal(warnings[1].elementType, "shape");
  const parsed = await parsePptx(buffer);
  t.after(() => releasePptxResources(parsed));
  assert.equal(parsed.slides[0].fill?.type, "pattern");
  assert.equal(parsed.slides[0].fill?.value.type, "wave");
  const [first, second] = parsed.slides[0].elements;
  assert.ok(first.type === "shape" && first.shapType === "triangle");
  assert.equal(second.left, 24);
  assert.equal(second.top, 45);
  assert.match(parsed.slideTexts[0], /保留文字/);
});
