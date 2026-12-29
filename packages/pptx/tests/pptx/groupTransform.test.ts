import assert from "node:assert/strict";
import { test } from "node:test";
import { rotateElementsGroup, scaleElementsGroup } from "../../src/utils/geometry.js";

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
