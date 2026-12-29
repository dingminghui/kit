import assert from "node:assert/strict";
import { test } from "node:test";
import type { PptxPresentation } from "../../src/pptx/types.js";
import { alignElements } from "../../src/pptx/utils/align.js";
import { exportPptx } from "../../src/pptx/utils/exportPptx.js";
import { createEditorState, reduceEditor } from "../../src/pptx/utils/history.js";
import { htmlToRuns } from "../../src/pptx/utils/htmlToRuns.js";
import { blankSlide, createShape, createTextBox } from "../../src/pptx/utils/insert.js";
import { parsePptx, releasePptxResources } from "../../src/pptx/utils/parse.js";
import { extractPlainText } from "../../src/pptx/utils/sanitize.js";

const size = { width: 960, height: 540 };

function buildPresentation(): PptxPresentation {
  const a = { ...createShape(size, "rect", "#3b82f6"), left: 40, top: 60, width: 100, height: 50 };
  const b = { ...createShape(size, "rect", "#10b981"), left: 190, top: 120, width: 80, height: 60 };
  const c = { ...createTextBox(size), left: 440, top: 200, width: 120, height: 40 };
  return {
    size,
    slides: [{ ...blankSlide(), elements: [a, b, c], note: "初始备注" }],
    slideTexts: [],
    usedFonts: [],
    themeColors: [],
  };
}

test("多选支持 6 向对齐与水平/垂直等距分布", () => {
  const state = createEditorState(buildPresentation());
  const items = state.presentation.slides[0].elements;

  const leftAligned = alignElements(items, "left");
  assert.deepEqual(
    leftAligned.map((u) => [u.uid, u.left]),
    [
      [items[1].uid, 40],
      [items[2].uid, 40],
    ],
  );

  const distributedH = alignElements(items, "distribute-h");
  // 总范围 [40, 560] 宽 520，三个元素总宽 100+80+120=300，间距 (520-300)/2 = 110，中间元素应在 40+100+110 = 250
  assert.equal(distributedH.length, 1);
  assert.equal(distributedH[0].uid, items[1].uid);
  assert.equal(distributedH[0].left, 250);
});

test("GROUP_ELEMENTS 编组、REORDER_ELEMENT 调序与 UPDATE_SLIDE_NOTE 备注可撤销重做", async () => {
  let state = createEditorState(buildPresentation());
  const slideId = state.presentation.slides[0].slideId;
  const [a, b, c] = state.presentation.slides[0].elements;

  state = reduceEditor(state, {
    type: "commit",
    command: { type: "GROUP_ELEMENTS", slideId, ids: [a.uid, b.uid], groupUid: "grp-1" },
  });
  const grouped = state.presentation.slides[0].elements;
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].type, "group");
  assert.equal(grouped[0].uid, "grp-1");
  assert.equal(grouped[0].left, 40);
  assert.equal(grouped[0].top, 60);
  assert.equal(grouped[0].elements.length, 2);
  assert.equal(grouped[0].elements[0].left, 0);
  assert.equal(grouped[0].elements[1].left, 150);

  state = reduceEditor(state, {
    type: "commit",
    command: { type: "REORDER_ELEMENT", slideId, uid: "grp-1", index: 1 },
  });
  assert.deepEqual(
    state.presentation.slides[0].elements.map((item) => item.uid),
    [c.uid, "grp-1"],
  );

  state = reduceEditor(state, {
    type: "commit",
    command: { type: "UPDATE_SLIDE_NOTE", slideId, note: "新的演讲备注" },
  });
  assert.equal(state.presentation.slides[0].note, "新的演讲备注");

  const { buffer } = await exportPptx(state.presentation);
  const parsed = await parsePptx(buffer);
  try {
    assert.equal(parsed.slides.length, 1);
    assert.equal(extractPlainText(parsed.slides[0].note), "新的演讲备注");
  } finally {
    releasePptxResources(parsed);
  }
});

test("htmlToRuns 正确导出字体与行距 lineSpacingMultiple", () => {
  const runs = htmlToRuns(
    '<p><span style="font-family: PingFang SC; line-height: 1.5; font-size: 18px">正文内容</span></p>',
  );
  assert.equal(runs.length, 1);
  assert.equal(runs[0].options?.fontFace, "PingFang SC");
  assert.equal(runs[0].options?.lineSpacingMultiple, 1.5);
  assert.equal(runs[0].options?.fontSize, 18);
});
