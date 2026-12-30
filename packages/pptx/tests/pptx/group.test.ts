import assert from "node:assert/strict";
import { test } from "node:test";
import { isMoveableDeepPenetrationTarget } from "../../src/hooks/usePptxCanvasGestures.js";
import type { EditorCommand, Geometry, PptxElement, PptxPresentation } from "../../src/types.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { center, resizeElement } from "../../src/utils/geometry.js";
import {
  doubleClickTarget,
  hitTest,
  resolveHit,
  transformSelection,
} from "../../src/utils/gestures.js";
import {
  findElementById,
  findElementPath,
  groupScope,
  localToWorld,
  localUpdates,
  worldToLocal,
} from "../../src/utils/group.js";
import { createEditorState, reduceEditor } from "../../src/utils/history.js";
import { blankSlide, createImage, createShape, createTextBox } from "../../src/utils/insert.js";
import { normalizeElements } from "../../src/utils/normalize.js";
import { parsePptx, releasePptxResources } from "../../src/utils/parse.js";
import { createTable } from "../../src/utils/table.js";

const size = { width: 800, height: 600 };
const point = { x: 360, y: 290 };
function text(content: string, left: number, order: number) {
  return { ...createTextBox(size), content, left, top: 20, width: 80, height: 40, order };
}

function fixture() {
  const inner: PptxElement = {
    type: "group",
    id: "inner",
    order: 0,
    left: 50,
    top: 40,
    width: 200,
    height: 120,
    rotate: 90,
    isFlipH: false,
    isFlipV: true,
    elements: [{ ...text("甲", 20, 0), rotate: 15 }, text("乙", 115, 1)],
  };
  const outer: PptxElement = {
    type: "group",
    id: "outer",
    order: 1,
    left: 100,
    top: 100,
    width: 400,
    height: 240,
    rotate: 90,
    isFlipH: true,
    isFlipV: false,
    elements: [inner],
  };
  const doc: PptxPresentation = {
    size,
    slides: [{ ...blankSlide(), elements: [text("前", 0, 0), outer, text("后", 600, 2)] }],
    slideTexts: [],
    usedFonts: [],
    themeColors: [],
  };
  let state = createEditorState(doc);
  const slide = () => state.presentation.slides[0];
  const { slideId, elements } = slide();
  const group = elements[1];
  assert.ok(group.type === "group");
  const nested = group.elements[0];
  assert.ok(nested.type === "group");
  const path = [group.uid, nested.uid];
  const uid = nested.elements[0].uid;
  function commit(command: EditorCommand) {
    const previous = state;
    state = reduceEditor(state, { type: "commit", command });
    assert.notEqual(state, previous);
    const undo = reduceEditor(state, { type: "undo" });
    assert.equal(undo.presentation, previous.presentation);
    const redo = reduceEditor(undo, { type: "redo" });
    assert.equal(redo.presentation, state.presentation);
    state = redo;
  }
  return { slideId, slide, uid, path, commit, read: () => state.presentation };
}

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-5, `${actual} ≠ ${expected}`);
}

function sameBox(actual: Geometry, expected: Geometry) {
  for (const key of ["left", "top", "width", "height", "rotate"] as const)
    near(actual[key] ?? 0, expected[key] ?? 0);
}

test("逐层双击进入组合和内联编辑，Alt 直达叶子，外部点击退回最近的祖先", () => {
  const { slide, path, uid } = fixture();
  const { elements } = slide();
  const root = groupScope(elements, []);
  assert.equal(hitTest(elements, point, 1)?.uid, path[0]);
  const first = doubleClickTarget(elements, root, point, 1)!;
  assert.deepEqual(first, { path: [path[0]], ids: [path[1]], editId: null });
  const second = doubleClickTarget(elements, groupScope(elements, first.path), point, 1)!;
  assert.deepEqual(second, { path, ids: [uid], editId: null });
  const scope = groupScope(elements, second.path);
  assert.equal(doubleClickTarget(elements, scope, point, 1)?.editId, uid);
  const direct = resolveHit(elements, root, point, 1, true);
  assert.deepEqual(direct.scope.path, path);
  assert.equal(direct.item?.uid, uid);
  assert.deepEqual(resolveHit(elements, scope, { x: 300, y: 80 }, 1, false).scope.path, [path[0]]);
  assert.deepEqual(resolveHit(elements, scope, { x: 30, y: 40 }, 1, false).scope.path, []);
  assert.deepEqual(
    findElementPath(elements, uid)?.map((item) => item.uid),
    [...path, uid],
  );
  assert.equal(findElementById(elements, uid), scope.children[0]);
  sameBox(scope.items[0], { left: 320, top: 270, width: 80, height: 40, rotate: 15 });
  assert.equal(scope.items[0].isFlipH, true);
  assert.equal(scope.items[0].isFlipV, true);
});

test("穿透双击直接编辑旋转翻转的多层组合内文字", () => {
  const { slide, path, uid } = fixture();
  const { elements } = slide();
  const target = doubleClickTarget(elements, groupScope(elements, []), point, 1, true);
  assert.deepEqual(target, { path, ids: [uid], editId: uid });
});

function group(elements: PptxElement[]): PptxElement {
  return {
    type: "group",
    id: "group",
    order: 0,
    left: 50,
    top: 30,
    ...size,
    rotate: 0,
    isFlipH: false,
    isFlipV: false,
    elements,
  };
}

test("穿透双击返回组合内形状、表格单元格和图片的编辑目标", () => {
  const elements = normalizeElements(
    [
      group([
        { ...createShape(size, "rect", "#123456"), left: 0, top: 0 },
        createTable(size, 2, 2),
        { ...createImage(size, { url: "图", width: 80, height: 60 }), left: 0, top: 400 },
      ]),
    ],
    "direct",
  );
  const path = [elements[0].uid];
  const [shape, table, image] = groupScope(elements, path).items;
  const hit = (x: number, y: number) =>
    doubleClickTarget(elements, groupScope(elements, []), { x, y }, 1, true);
  assert.deepEqual(hit(100, 80), { path, ids: [shape.uid], editId: shape.uid });
  assert.deepEqual(hit(500, 340), {
    path,
    ids: [table.uid],
    editId: null,
    tableCell: { uid: table.uid, row: 1, col: 1 },
  });
  assert.deepEqual(hit(90, 460), { path, ids: [image.uid], editId: null, cropId: image.uid });
});

test("组合单轴缩放仅保护无文字细条的厚度，双轴缩放仍按比例调整", () => {
  const strip = {
    ...createShape(size, "rect", "#123456"),
    left: 20,
    top: 30,
    width: 48,
    height: 6,
  };
  function resize(sx: number, sy: number) {
    const { slide, slideId, commit } = fixture();
    const element = group([
      strip,
      { ...strip, width: 4, height: 60 },
      { ...strip, height: 24 },
      { ...strip, content: "<p>标题</p>" },
      { ...strip, width: 47 },
      { ...strip, width: 80, height: 7 },
    ]);
    commit({ type: "INSERT_ELEMENTS", slideId, elements: [element] });
    const uid = slide().elements.at(-1)!.uid;
    commit({
      type: "UPDATE_ELEMENTS_GEOMETRY",
      slideId,
      updates: [{ uid, width: size.width * sx, height: size.height * sy }],
    });
    return groupScope(slide().elements, [uid]).children;
  }
  const [horizontal, vertical, rect, label, short, thick] = resize(1, 2);
  assert.equal(horizontal.top, 60);
  assert.equal(horizontal.height, 6);
  assert.equal(vertical.height, 120);
  assert.equal(rect.height, 48);
  assert.equal(label.height, 12);
  assert.equal(short.height, 12);
  assert.equal(thick.height, 14);
  const [wide, line] = resize(2, 1);
  assert.equal(wide.width, 96);
  assert.equal(line.left, 40);
  assert.equal(line.width, 4);
  const [scaledStrip, scaledLine] = resize(2, 3);
  assert.equal(scaledStrip.height, 18);
  assert.equal(scaledLine.width, 8);
});

test("任意旋转和翻转的坐标正反换算", () => {
  for (const isFlipH of [true, false])
    for (const isFlipV of [true, false]) {
      const parent = { left: 52, top: -13, width: 140, height: 77, rotate: 37, isFlipH, isFlipV };
      const back = worldToLocal(localToWorld(point, parent), parent);
      near(back.x, point.x);
      near(back.y, point.y);
    }
});

test("组合内移动、缩放、旋转、改字、层级与删除可逐步撤销和重做", () => {
  const { slide, slideId, path, uid, commit, read } = fixture();
  const before = slide();
  const scope = () => groupScope(slide().elements, path);
  const item = () => scope().items.find((item) => item.uid === uid)!;
  const start = item();
  const move = transformSelection(
    { pointerId: 1, mode: "move", items: [start], others: [], start: point, moved: true },
    { x: 377, y: 298 },
    false,
    size,
    1,
  );
  commit({
    type: "UPDATE_ELEMENTS_GEOMETRY",
    slideId,
    updates: localUpdates([start], move.updates, scope().parent),
  });
  near(item().left, 337);
  assert.deepEqual(move.guides?.horizontal, [300]);
  near(item().top, 280);
  const resized = resizeElement(item(), "se", { x: 20, y: 14 });
  const next = { ...resized, rotate: 63 };
  commit({
    type: "UPDATE_ELEMENTS_GEOMETRY",
    slideId,
    updates: localUpdates([item()], [{ uid, ...next }], scope().parent),
  });
  sameBox(item(), next);
  commit({ type: "UPDATE_ELEMENT_PROPS", slideId, uid, props: { content: "<p>新</p>" } });
  assert.equal(read().slideTexts[0], "前\n新\n乙\n后");
  commit({ type: "REORDER_ZINDEX", slideId, ids: [uid], action: "front" });
  assert.equal(read().slideTexts[0], "前\n乙\n新\n后");
  assert.equal(item().order, 1);
  commit({ type: "DELETE_ELEMENTS", slideId, ids: [uid] });
  assert.equal(findElementById(slide().elements, uid), undefined);
  assert.equal(read().slideTexts[0], "前\n乙\n后");
  assert.equal(before.elements[0], slide().elements[0]);
  assert.equal(before.elements[2], slide().elements[2]);
  assert.deepEqual(center(start), point);
});

test("原层级拆组保留世界几何、图层和标识，导出回读位置与旋转一致", async (t) => {
  const { slide, slideId, path, commit, read } = fixture();
  const original = groupScope(slide().elements, path).items;
  for (const id of [...path].reverse()) {
    commit({ type: "UNGROUP_ELEMENTS", slideId, ids: [id] });
    const items = groupScope(slide().elements, path).items;
    for (const item of original) {
      const after = items.find((el) => el.uid === item.uid)!;
      sameBox(after, item);
      assert.equal(after.isFlipH, item.isFlipH);
      assert.equal(after.isFlipV, item.isFlipV);
    }
  }
  assert.deepEqual(
    slide().elements.map((item) => item.order),
    [0, 1, 2, 3],
  );
  assert.equal(read().slideTexts[0], "前\n甲\n乙\n后");
  const result = await exportPptx(read());
  assert.deepEqual(result.warnings, []);
  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  assert.equal(parsed.slideTexts[0], "前\n甲\n乙\n后");
  const first = parsed.slides[0].elements[1];
  assert.ok(first.type === "text");
  sameBox(first, original[0]);
  assert.equal(first.isFlipH, true);
  assert.equal(first.isFlipV, true);
});

test("图示可下钻和拆组，清空子元素后不会恢复原始备用文字", () => {
  const { slide, slideId, commit, read } = fixture();
  commit({
    type: "INSERT_ELEMENTS",
    slideId,
    elements: [
      {
        type: "diagram",
        id: "图示",
        order: 0,
        left: 500,
        top: 100,
        width: 200,
        height: 120,
        textList: ["旧文字"],
        elements: [text("图示文字", 20, 0)],
      },
    ],
  });
  const diagram = slide().elements.at(-1)!;
  const target = doubleClickTarget(
    slide().elements,
    groupScope(slide().elements, []),
    { x: 550, y: 130 },
    1,
  )!;
  assert.deepEqual(target.path, [diagram.uid]);
  const copy = createEditorState(read());
  const ungroup = reduceEditor(copy, {
    type: "commit",
    command: {
      type: "UNGROUP_ELEMENTS",
      slideId,
      ids: [copy.presentation.slides[0].elements.at(-1)!.uid],
    },
  });
  const child = ungroup.presentation.slides[0].elements.at(-1)!;
  assert.equal(child.left, 520);
  assert.equal(child.top, 120);
  commit({ type: "DELETE_ELEMENTS", slideId, ids: target.ids });
  assert.equal(read().slideTexts[0], "前\n甲\n乙\n后");
});

test("细线和小图标按屏幕像素扩展局部短轴热区", () => {
  const line = { ...createShape(size, "rect", "#123456"), left: 100, top: 100 };
  const [h, v, r] = normalizeElements(
    [
      { ...line, width: 80, height: 1 },
      { ...line, width: 2, height: 80 },
      { ...line, width: 80, height: 1, rotate: 90 },
    ],
    "line",
  );
  assert.equal(hitTest([h], { x: 130, y: 106 }, 1), h);
  assert.equal(hitTest([h], { x: 130, y: 108 }, 1), undefined);
  assert.equal(hitTest([v], { x: 107, y: 140 }, 1), v);
  assert.equal(hitTest([v], { x: 107, y: 140 }, 2), undefined);
  assert.equal(hitTest([r], { x: 146, y: 120 }, 1), r);
  assert.equal(hitTest([h], { x: 95, y: 100 }, 1), undefined);
});

test("透明大框内部让位于底层文字，边缘、填充和独立空壳仍可命中", () => {
  const frame = {
    ...createShape(size, "rect", "rgba(0,0,0,0)"),
    left: 0,
    top: 0,
    width: 300,
    height: 200,
    order: 1,
    content: "<p>&nbsp;<br></p>",
  };
  const [label, top] = normalizeElements([text("底层", 0, 0), frame], "shell");
  assert.equal(hitTest([label, top], { x: 40, y: 40 }, 1), label);
  assert.equal(hitTest([label, top], { x: 1, y: 40 }, 1), top);
  assert.equal(hitTest([label, top], { x: 230, y: 40 }, 1), top);
  const [filled] = normalizeElements(
    [{ ...frame, fill: { type: "color", value: "#ffffff" } }],
    "solid",
  );
  assert.equal(hitTest([label, filled], { x: 40, y: 40 }, 1), filled);
});

test("isMoveableDeepPenetrationTarget 仅放行 .moveable-area 内部区并排除缩放旋转手柄", () => {
  const originalElement = globalThis.Element;
  class FakeElement {
    constructor(private classes: Set<string>) {}
    closest(selector: string) {
      for (const token of selector.split(",")) {
        const cls = token.trim().replace(/^\./, "");
        if (this.classes.has(cls)) return this;
      }
      return null;
    }
  }
  globalThis.Element = FakeElement as unknown as typeof Element;
  try {
    assert.equal(
      isMoveableDeepPenetrationTarget(
        new FakeElement(new Set(["moveable-area"])) as unknown as EventTarget,
      ),
      true,
    );
    assert.equal(
      isMoveableDeepPenetrationTarget(
        new FakeElement(new Set(["moveable-area", "moveable-control"])) as unknown as EventTarget,
      ),
      false,
    );
    assert.equal(
      isMoveableDeepPenetrationTarget(
        new FakeElement(new Set(["moveable-rotation-control"])) as unknown as EventTarget,
      ),
      false,
    );
    assert.equal(
      isMoveableDeepPenetrationTarget(
        new FakeElement(new Set(["moveable-line"])) as unknown as EventTarget,
      ),
      false,
    );
    assert.equal(isMoveableDeepPenetrationTarget(null), false);
  } finally {
    globalThis.Element = originalElement;
  }
});
