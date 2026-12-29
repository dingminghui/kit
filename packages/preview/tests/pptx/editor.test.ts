import assert from "node:assert/strict";
import { test } from "node:test";
import type { Slide, Text } from "pptxtojson";
import type { EditorCommand, PptxPresentation, Rect, ResizeHandle } from "../../src/pptx/types.js";
import {
  computeSnapGuides,
  intersects,
  resizeElement,
  rotationAngle,
  toLogicalDelta,
  unionBounds,
} from "../../src/pptx/utils/geometry.js";
import { hitTest, transformSelection } from "../../src/pptx/utils/gestures.js";
import { createEditorState, reduceEditor } from "../../src/pptx/utils/history.js";
import { AssetRegistry, normalizePresentation } from "../../src/pptx/utils/normalize.js";

const size = { width: 800, height: 600 };
const box = { left: 10, top: 30, width: 120, height: 60 };
const fill = { type: "color", value: "transparent" } as const;

function text(content: string, order: number): Text {
  return {
    ...box,
    type: "text",
    id: "1",
    content,
    order,
    rotate: 0,
    fill,
    borderColor: "",
    borderWidth: 0,
    borderType: "solid",
    borderStrokeDasharray: "",
    isFlipH: false,
    isFlipV: false,
    isVertical: false,
    vAlign: "top",
    wrap: true,
    name: content,
  };
}

function fixture(): PptxPresentation {
  const slide: Slide = {
    fill,
    note: "",
    layoutElements: [],
    elements: [text("乙", 8), text("甲", 3), text("丙", 9)],
  };
  return {
    slides: [slide, { ...slide, elements: [] }],
    size,
    themeColors: [],
    usedFonts: [],
    slideTexts: [],
  };
}

test("归一化保留输入，母版、组合、图示与重复来源 ID 分别分配标识", () => {
  const doc = fixture();
  const slide = doc.slides[0];
  slide.layoutElements = [text("母版", 1)];
  slide.elements.push({
    ...box,
    type: "group",
    id: "1",
    order: 99,
    rotate: 0,
    isFlipH: false,
    isFlipV: false,
    elements: [
      { ...box, type: "diagram", id: "1", order: 1, elements: [text("子元素", 1)], textList: [] },
    ],
  });
  const original = structuredClone(doc);
  const normalized = normalizePresentation(doc);
  assert.deepEqual(doc, original);
  assert.deepEqual(normalizePresentation(doc), normalized);
  const { elements, layoutElements } = normalized.slides[0];
  assert.deepEqual(
    elements.map((item) => item.order),
    [0, 1, 2, 3],
  );
  const group = elements[3];
  assert.ok(group.type === "group");
  const diagram = group.elements[0];
  assert.ok(diagram.type === "diagram");
  const items = [...layoutElements, ...elements, diagram, ...diagram.elements];
  assert.equal(new Set(items.map((item) => item.uid)).size, items.length);
  assert.equal(normalized.slideTexts[0], "母版\n甲\n乙\n丙\n子元素");
});

test("所有缩放方向在任意旋转和等比约束下固定对侧锚点", () => {
  const handles: ResizeHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
  for (const rotate of [0, 37, 90, 227])
    for (const handle of handles)
      for (const lock of [true, false]) {
        const angle = (rotate * Math.PI) / 180;
        function anchor(rect: Rect) {
          const x =
            ((Number(handle.includes("w")) - Number(handle.includes("e"))) * rect.width) / 2;
          const y =
            ((Number(handle.includes("n")) - Number(handle.includes("s"))) * rect.height) / 2;
          return [
            rect.left + rect.width / 2 + x * Math.cos(angle) - y * Math.sin(angle),
            rect.top + rect.height / 2 + x * Math.sin(angle) + y * Math.cos(angle),
          ];
        }
        for (const delta of [
          { x: 12, y: -20 },
          { x: -400, y: 310 },
        ]) {
          const result = resizeElement({ ...box, rotate }, handle, delta, lock);
          assert.ok(result.width >= 16 && result.height >= 16);
          if (lock) assert.equal(result.width / result.height, 2);
          assert.ok(anchor(result).every((value, i) => Math.abs(value - anchor(box)[i]) < 1e-8));
        }
      }
});

test("按缩放比例换算、吸附和旋转，排除旋转外接矩形空角", () => {
  assert.deepEqual(toLogicalDelta({ x: 10, y: -6 }, 2), { x: 5, y: -3 });
  const target = { ...box, left: 342, top: 33 };
  const snap = computeSnapGuides(target, size, [box], 1);
  assert.equal(snap.left, 340);
  assert.deepEqual(snap.vertical, [400]);
  assert.equal(snap.top, 30);
  assert.deepEqual(snap.horizontal, [30, 60, 90]);
  assert.equal(computeSnapGuides(target, size, [box], 3).left, 342);
  assert.equal(rotationAngle(box, { x: 70, y: 0 }, { x: 135, y: 62 }, true), 90);
  const rotated = { ...box, rotate: 45 };
  const bounds = unionBounds([rotated]);
  assert.ok(!intersects({ ...bounds, width: 1, height: 1 }, rotated));
  assert.ok(intersects(box, rotated));
});

test("拖动多选共用一个吸附偏移，点击优先选中顶层", () => {
  const items = normalizePresentation(fixture()).slides[0].elements;
  assert.equal(hitTest(items, { x: 30, y: 40 }, 1), items[2]);
  const { updates } = transformSelection(
    { pointerId: 1, start: { x: 30, y: 40 }, mode: "move", items, others: [], moved: true },
    { x: 21, y: 9 },
    false,
    size,
    1,
  );
  assert.deepEqual(
    updates,
    items.map(({ uid }) => ({ uid, left: 0, top: 0 })),
  );
});

test("预览取消与提交、撤销重做、保存后分支、历史容量", () => {
  let state = createEditorState(fixture());
  const initial = state.presentation;
  const { slideId, elements } = initial.slides[0];
  const command = (left: number): EditorCommand => ({
    type: "UPDATE_ELEMENTS_GEOMETRY",
    slideId,
    updates: [{ uid: elements[0].uid, left }],
  });
  state = reduceEditor(state, { type: "preview", command: command(50) });
  assert.equal(state.past.length, 0);
  assert.equal(reduceEditor(state, { type: "cancel" }).presentation, initial);
  state = reduceEditor(state, { type: "preview", command: command(100) });
  state = reduceEditor(state, { type: "commit" });
  assert.equal(state.past.length, 1);
  assert.equal(state.presentation.slideTexts, initial.slideTexts);
  assert.equal(state.presentation.slides[1], initial.slides[1]);
  assert.equal(initial.slides[0].elements[0].left, 10);
  state = reduceEditor(state, { type: "save" });
  state = reduceEditor(state, { type: "undo" });
  assert.equal(state.presentation, initial);
  const redo = reduceEditor(state, { type: "redo" });
  assert.equal(redo.version, redo.savedVersion);
  assert.equal(redo.presentation.slides[0].elements[0].left, 100);
  state = reduceEditor(state, { type: "commit", command: command(30) });
  assert.notEqual(state.version, state.savedVersion);
  assert.equal(state.future.length, 0);
  for (let i = 0; i < 100; i++)
    state = reduceEditor(state, { type: "commit", command: command(i) });
  assert.equal(state.past.length, 80);
});

test("页级命令、图层和增删改同步更新文字索引", () => {
  let state = createEditorState(fixture());
  function run(command: EditorCommand) {
    state = reduceEditor(state, { type: "commit", command });
    return state.presentation;
  }
  const { slideId, elements } = state.presentation.slides[0];
  const uid = elements[0].uid;
  for (const [action, expected] of [
    ["forward", "乙甲丙"],
    ["front", "乙丙甲"],
    ["backward", "乙甲丙"],
    ["back", "甲乙丙"],
  ] as const) {
    assert.equal(
      run({ type: "REORDER_ZINDEX", slideId, ids: [uid], action }).slideTexts[0].replaceAll(
        "\n",
        "",
      ),
      expected,
    );
  }
  run({ type: "DELETE_ELEMENTS", slideId, ids: [elements[1].uid] });
  run({ type: "INSERT_ELEMENTS", slideId, elements: [elements[0]] });
  const edited = run({ type: "UPDATE_ELEMENT_PROPS", slideId, uid, props: { content: "新" } });
  assert.equal(edited.slideTexts[0], "新\n丙\n甲");
  assert.notEqual(edited.slides[0].elements[2].uid, uid);
  const copy = run({ type: "DUPLICATE_SLIDE", slideId }).slides[1];
  assert.notEqual(copy.slideId, slideId);
  assert.notEqual(copy.elements[0].uid, uid);
  run({ type: "DELETE_SLIDE", slideId });
  run({ type: "ADD_SLIDE", slide: fixture().slides[0] });
  assert.deepEqual(run({ type: "REORDER_SLIDE", slideId: copy.slideId, index: 2 }).slideTexts, [
    "",
    "甲\n乙\n丙",
    "新\n丙\n甲",
  ]);
  assert.equal(
    run({
      type: "UPDATE_SLIDE_FILL",
      slideId: copy.slideId,
      fill: { ...fill, value: "currentColor" },
    }).slides[2].fill.value,
    "currentColor",
  );
});

test("现有与新增资源在文稿生命周期结束时统一释放", async () => {
  const doc = fixture();
  const url = URL.createObjectURL(new Blob(["初始"]));
  doc.slides[0].fill = { type: "image", value: { ref: "", base64: "", blob: url, opacity: 1 } };
  const registry = new AssetRegistry(doc);
  const added = registry.registerBlob(new Blob(["新增"]));
  for (const src of [url, added.url]) assert.ok((await fetch(src)).ok);
  registry.dispose();
  registry.dispose();
  for (const src of [url, added.url]) await assert.rejects(fetch(src));
});
