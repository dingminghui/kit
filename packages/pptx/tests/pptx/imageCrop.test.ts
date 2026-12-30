import assert from "node:assert/strict";
import { test } from "node:test";
import { createEditorRuntime } from "../../src/editor/runtime.js";
import type { EditorCommand, Rect, ResizeHandle } from "../../src/types.js";
import { center, rotateVector } from "../../src/utils/geometry.js";
import { getFullImageFrame, panImageInCrop, resizeImageCrop } from "../../src/utils/imageCrop.js";
import { blankSlide, createImage } from "../../src/utils/insert.js";

const image = { left: 50, top: 80, width: 280, height: 120, rect: { l: 10, r: 20, t: 25, b: 15 } };
const handles: ResizeHandle[] = ["n", "e", "s", "w", "nw", "ne", "se", "sw"];
const size = { width: 960, height: 540 };

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} ≠ ${expected}`);
}

function sameFrame(actual: Rect, expected: Rect, rotate: number) {
  for (const key of ["left", "top", "width", "height"] as const) near(actual[key], expected[key]);
  for (const [x, y] of [
    [0, 0],
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ]) {
    function point(frame: Rect) {
      const mid = center(frame);
      const offset = rotateVector({ x: (x * frame.width) / 2, y: (y * frame.height) / 2 }, rotate);
      return { x: mid.x + offset.x, y: mid.y + offset.y };
    }
    near(point(actual).x, point(expected).x);
    near(point(actual).y, point(expected).y);
  }
}

test("八个手柄按原图尺寸裁切，旋转前后原图中心和四角均固定", () => {
  assert.deepEqual(getFullImageFrame(image), {
    left: 10,
    top: 30,
    width: 400,
    height: 200,
    visibleW: 70,
    visibleH: 60,
  });
  for (const rotate of [0, 30, 90, 217]) {
    const initial = { ...image, rotate };
    const frame = getFullImageFrame(initial);
    for (const handle of handles) {
      const delta = rotateVector({ x: 20, y: 10 }, rotate);
      const next = resizeImageCrop(initial, handle, delta);
      near(next.rect.l, handle.includes("w") ? 15 : 10);
      near(next.rect.r, handle.includes("e") ? 15 : 20);
      near(next.rect.t, handle.includes("n") ? 30 : 25);
      near(next.rect.b, handle.includes("s") ? 10 : 15);
      sameFrame(getFullImageFrame({ ...initial, ...next }), frame, rotate);
    }
  }
});

test("裁切限制在原图和最小可见比例之间，恢复时不放大原图", () => {
  const min = resizeImageCrop(image, "nw", { x: 1e4, y: 1e4 });
  assert.deepEqual(min.rect, { l: 75, r: 20, t: 80, b: 15 });
  near(min.width, 20);
  near(min.height, 10);
  const expand = resizeImageCrop(min, "nw", { x: -1e4, y: -1e4 });
  const full = resizeImageCrop(expand, "se", { x: 1e4, y: 1e4 });
  assert.deepEqual(full.rect, { l: 0, r: 0, t: 0, b: 0 });
  sameFrame(full, getFullImageFrame(image), 0);
  const limited = resizeImageCrop(full, "se", { x: -1e4, y: -1e4 }, 10);
  assert.deepEqual(limited.rect, { l: 0, r: 90, t: 0, b: 90 });
});

test("旋转后框内平移保持可见比例与外框，原图随指针移动并在边界停止", () => {
  const initial = { ...image, rotate: 90 };
  const before = getFullImageFrame(initial);
  for (const [distance, l, t] of [
    [20, 5, 15],
    [1000, 0, 0],
    [-1000, 30, 40],
  ]) {
    const delta = rotateVector({ x: distance, y: distance }, 90);
    const { rect, ...box } = panImageInCrop(initial, delta);
    assert.deepEqual(box, { left: 50, top: 80, width: 280, height: 120 });
    near(rect.l, l);
    near(rect.t, t);
    near(rect.l + rect.r, 30);
    near(rect.t + rect.b, 40);
    const after = getFullImageFrame({ ...initial, rect });
    near(after.visibleW, before.visibleW);
    near(after.visibleH, before.visibleH);
    if (distance === 20) {
      near(after.left - before.left, delta.x);
      near(after.top - before.top, delta.y);
    }
  }
});

test("多次预览后只提交一条裁切命令，取消、撤销、重做均还原完整几何", () => {
  const commands: EditorCommand[] = [];
  const runtime = createEditorRuntime({
    initialPresentation: {
      size,
      slides: [blankSlide()],
      slideTexts: [""],
      themeColors: [],
      usedFonts: [],
    },
    onCommand: (command) => commands.push(command),
  });
  try {
    const { insertImage, startImageCrop, previewImageCrop, finishImageCrop, undo, redo } =
      runtime.commands;
    insertImage({ url: "blob:crop", width: 400, height: 200 }, { rotate: 30 });
    const read = () => runtime.read().activeSlide?.elements[0];
    const initial = read();
    assert.ok(initial?.type === "image");
    commands.length = 0;
    const next = resizeImageCrop(initial, "nw", { x: 50, y: 80 });
    startImageCrop(initial.uid);
    previewImageCrop(initial.uid, next);
    assert.deepEqual(read(), { ...initial, ...next });
    finishImageCrop(false);
    assert.deepEqual(read(), initial);
    assert.equal(commands.length, 0);

    startImageCrop(initial.uid);
    previewImageCrop(initial.uid, next);
    const panned = panImageInCrop({ ...initial, ...next }, { x: 10, y: 15 });
    previewImageCrop(initial.uid, panned);
    finishImageCrop(true);
    assert.equal(commands.length, 1);
    assert.equal(commands[0].type, "UPDATE_ELEMENT_PROPS");
    assert.deepEqual(read(), { ...initial, ...panned });
    undo();
    assert.deepEqual(read(), initial);
    redo();
    assert.deepEqual(read(), { ...initial, ...panned });
  } finally {
    runtime.dispose();
  }
});

test("旋转翻转的组合内裁切按父级局部坐标写回", () => {
  const slide = blankSlide();
  slide.elements.push({
    type: "group",
    id: "parent",
    order: 0,
    left: 90,
    top: 45,
    width: 600,
    height: 300,
    rotate: 90,
    isFlipH: true,
    isFlipV: false,
    elements: [createImage(size, { url: "blob:crop", width: 300, height: 160 })],
  });
  const runtime = createEditorRuntime({
    initialPresentation: {
      size,
      slides: [slide],
      slideTexts: [""],
      themeColors: [],
      usedFonts: [],
    },
  });
  try {
    const group = runtime.read().activeSlide?.elements[0];
    assert.ok(group?.type === "group");
    const uid = group.elements[0].uid;
    runtime.commands.startImageCrop(uid);
    const initial = runtime.read().selectedElements[0];
    assert.ok(initial.type === "image");
    const next = resizeImageCrop(initial, "w", { x: 0, y: 30 });
    near(next.rect.r, 10);
    runtime.commands.previewImageCrop(uid, next);
    runtime.commands.finishImageCrop(true);
    const after = runtime.read().selectedElements[0];
    assert.ok(after.type === "image");
    sameFrame(after, next, 90);
    sameFrame(getFullImageFrame(after), getFullImageFrame(initial), 90);
  } finally {
    runtime.dispose();
  }
});
