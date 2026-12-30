import assert from "node:assert/strict";
import { test } from "node:test";
import type { Rect } from "../../src/types.js";
import {
  center,
  resizeFromAnchor,
  resizeGroupChild,
  rotateElementsGroup,
  rotateVector,
  scaleElementsGroup,
  translatedPosition,
  unionBounds,
} from "../../src/utils/geometry.js";

test("多选成组缩放按组包围盒等比变换子元素位置与尺寸", () => {
  const items = [
    { uid: "a", left: 100, top: 100, width: 100, height: 50, rotate: 0 },
    { uid: "b", left: 200, top: 150, width: 100, height: 50, rotate: 15 },
  ];
  const before = { left: 100, top: 100, width: 200, height: 100 };
  const after = { left: 50, top: 50, width: 400, height: 200 };
  const scaled = scaleElementsGroup(items, before, after);
  assert.deepEqual(scaled[0], { uid: "a", left: 50, top: 50, width: 200, height: 100, rotate: 0 });
  assert.deepEqual(scaled[1], {
    uid: "b",
    left: 250,
    top: 150,
    width: 200,
    height: 100,
    rotate: 15,
  });
});

test("多选成组旋转围绕组中心旋转每个元素并累加角度", () => {
  const items = [
    { uid: "a", left: 0, top: 0, width: 40, height: 40, rotate: 0 },
    { uid: "b", left: 60, top: 0, width: 40, height: 40, rotate: 30 },
  ];
  const origin = { x: 50, y: 20 };
  const rotated = rotateElementsGroup(items, origin, 90);
  // a 中心 (20,20) 绕 (50,20) 顺时针旋转 90° -> (50,-10) -> left=30, top=-30
  assert.ok(Math.abs(rotated[0].left - 30) < 1e-6);
  assert.ok(Math.abs(rotated[0].top - -30) < 1e-6);
  assert.equal(rotated[0].rotate, 90);
  assert.equal(rotated[1].rotate, 120);
});

test("旋转单选按最终尺寸重算八个方向的对侧锚点，等比缩放时边中点不动", () => {
  const box = { left: 31.25, top: 88.5, width: 120, height: 60 };
  for (const rotate of [0, 30, 90, 153, 270]) {
    for (const dx of [-1, 0, 1])
      for (const dy of [-1, 0, 1]) {
        if (!dx && !dy) continue;
        function anchor(rect: Rect) {
          const mid = center(rect);
          const shift = rotateVector(
            { x: (dx * rect.width) / 2, y: (dy * rect.height) / 2 },
            rotate,
          );
          return { x: mid.x - shift.x, y: mid.y - shift.y };
        }
        const fixed = anchor(box);
        for (const [width, height] of [
          [160, 80],
          [32, 16],
          [120, 60],
          [213.7, 90.2],
        ]) {
          const next = resizeFromAnchor({ ...box, rotate }, [dx, dy], width, height);
          assert.ok(Math.abs(anchor(next).x - fixed.x) < 1e-6);
          assert.ok(Math.abs(anchor(next).y - fixed.y) < 1e-6);
        }
      }
  }
});

test("多选拖动和缩放只使用起点与子事件累计位移，重复帧和折返均不漂移", () => {
  const boxes = [
    { left: 20, top: 40, width: 80, height: 40 },
    { left: 140, top: 100, width: 40, height: 60 },
  ];
  const scale = 0.75;
  for (const factor of [1.25, 1.5, 1.5, 0.5, 1]) {
    const resized = boxes.map((base) => {
      const beforeTranslate = [
        (180 - base.left) * (1 - factor) * scale,
        (160 - base.top) * (1 - factor) * scale,
      ];
      const event = {
        width: base.width * factor * scale,
        height: base.height * factor * scale,
        drag: { beforeTranslate },
      };
      const next = resizeGroupChild(base, event, scale);
      const position = translatedPosition(base, beforeTranslate, scale);
      assert.equal(position.left, next.left);
      assert.equal(position.top, next.top);
      if (factor === 1) assert.deepEqual(next, base);
      return next;
    });
    const bounds = unionBounds(resized);
    assert.equal(bounds.left + bounds.width, 180);
    assert.equal(bounds.top + bounds.height, 160);
    assert.equal(bounds.width, 160 * factor);
    assert.equal(bounds.height, 120 * factor);
  }
});
