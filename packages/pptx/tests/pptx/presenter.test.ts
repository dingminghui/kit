import assert from "node:assert/strict";
import { test } from "node:test";
import { applyPresenterAction, resolvePresenterKeyAction } from "../../src/utils/presenterKeys.js";

test("resolvePresenterKeyAction 映射放映快捷键并忽略组合键", () => {
  for (const key of ["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"]) {
    assert.deepEqual(resolvePresenterKeyAction({ key }), { type: "next" });
  }
  for (const key of ["ArrowLeft", "ArrowUp", "PageUp", "Backspace"]) {
    assert.deepEqual(resolvePresenterKeyAction({ key }), { type: "prev" });
  }
  assert.deepEqual(resolvePresenterKeyAction({ key: "Home" }), { type: "first" });
  assert.deepEqual(resolvePresenterKeyAction({ key: "End" }), { type: "last" });
  assert.deepEqual(resolvePresenterKeyAction({ key: "Escape" }), { type: "exit" });

  assert.equal(resolvePresenterKeyAction({ key: "ArrowRight", ctrlKey: true }), null);
  assert.equal(resolvePresenterKeyAction({ key: "ArrowRight", metaKey: true }), null);
  assert.equal(resolvePresenterKeyAction({ key: "ArrowLeft", altKey: true }), null);
  assert.equal(resolvePresenterKeyAction({ key: "a" }), null);
});

test("applyPresenterAction 正确计算边界内目标页码", () => {
  assert.equal(applyPresenterAction(1, 5, { type: "prev" }), 1);
  assert.equal(applyPresenterAction(1, 5, { type: "next" }), 2);
  assert.equal(applyPresenterAction(5, 5, { type: "next" }), 5);
  assert.equal(applyPresenterAction(3, 5, { type: "first" }), 1);
  assert.equal(applyPresenterAction(3, 5, { type: "last" }), 5);
  assert.equal(applyPresenterAction(3, 5, { type: "exit" }), 3);
  assert.equal(applyPresenterAction(1, 0, { type: "next" }), 0);
});
