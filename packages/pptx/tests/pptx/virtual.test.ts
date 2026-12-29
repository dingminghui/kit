import assert from "node:assert/strict";
import { test } from "node:test";
import { getVisibleSlideRange, shouldMountSlide } from "../../src/utils/virtual.js";

test("getVisibleSlideRange 处理空文稿与零高度视口", () => {
  assert.deepEqual(
    getVisibleSlideRange({ count: 0, scrollTop: 0, viewportHeight: 600, slideHeight: 540 }),
    { start: 1, end: 0 },
  );
  assert.deepEqual(
    getVisibleSlideRange({ count: 10, scrollTop: 0, viewportHeight: 0, slideHeight: 540 }),
    { start: 1, end: 3 },
  );
  assert.deepEqual(
    getVisibleSlideRange({
      count: 2,
      scrollTop: 0,
      viewportHeight: 0,
      slideHeight: 540,
      overscan: 5,
    }),
    { start: 1, end: 2 },
  );
});

test("getVisibleSlideRange 按 scrollTop、视口高度、间距与 overscan 计算挂载窗口", () => {
  assert.deepEqual(
    getVisibleSlideRange({
      count: 20,
      scrollTop: 0,
      viewportHeight: 600,
      slideHeight: 540,
      gap: 16,
    }),
    { start: 1, end: 4 },
  );
  // 第 6~7 页在可视区内，overscan=2 时应挂载第 4~9 页。
  assert.deepEqual(
    getVisibleSlideRange({
      count: 20,
      scrollTop: 5 * 556,
      viewportHeight: 600,
      slideHeight: 540,
      gap: 16,
      overscan: 2,
    }),
    { start: 4, end: 9 },
  );
  // overscan=0 时仅挂载可视页。
  assert.deepEqual(
    getVisibleSlideRange({
      count: 20,
      scrollTop: 5 * 556,
      viewportHeight: 500,
      slideHeight: 540,
      gap: 16,
      overscan: 0,
    }),
    { start: 6, end: 6 },
  );
  // 底部边界不越过总页数。
  assert.deepEqual(
    getVisibleSlideRange({
      count: 8,
      scrollTop: 7 * 556,
      viewportHeight: 600,
      slideHeight: 540,
      gap: 16,
      overscan: 2,
    }),
    { start: 6, end: 8 },
  );
});

test("shouldMountSlide 始终保留目标页挂载", () => {
  const range = { start: 3, end: 6 };
  assert.equal(shouldMountSlide(3, range), true);
  assert.equal(shouldMountSlide(6, range), true);
  assert.equal(shouldMountSlide(2, range), false);
  assert.equal(shouldMountSlide(12, range, 12), true);
  assert.equal(shouldMountSlide(11, range, 12), false);
});
