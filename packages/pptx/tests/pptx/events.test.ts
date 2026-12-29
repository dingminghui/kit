import assert from "node:assert/strict";
import { test } from "node:test";
import type { StreamSseEvent } from "../../src/index.js";
import { createStreamState, reduceStreamEvent } from "../../src/index.js";

const taskId = "task";
const initial = createStreamState();
const init = reduceStreamEvent(initial, {
  type: "init",
  taskId,
  title: "季度总结",
  size: { width: 960, height: 540 },
  themeColors: ["#123456"],
  totalSlides: 3,
});
function ready(index: number): StreamSseEvent {
  return {
    type: "slide_ready",
    taskId,
    index,
    slide: {
      slideId: "id" + index,
      elements: [
        {
          type: "text",
          id: "t",
          order: 1,
          left: 0,
          top: 0,
          width: 200,
          height: 20,
          runs: [{ text: "标题" + index }],
        },
      ],
    },
  };
}

test("初始化骨架、阶段通知、单页失败、成功重试与完整结束", () => {
  assert.equal(initial.status, "idle");
  assert.equal(initial.presentation, null);
  assert.equal(init.title, "季度总结");
  assert.equal(init.status, "streaming");
  assert.equal(init.totalSlides, 3);
  assert.deepEqual(init.presentation, {
    size: { width: 960, height: 540 },
    themeColors: ["#123456"],
    slides: [],
    slideTexts: [],
    usedFonts: [],
  });
  const progress = reduceStreamEvent(init, {
    type: "status",
    taskId,
    stage: "style",
    message: "正在生成",
  });
  assert.equal(progress.stage, "style");
  assert.equal(progress.message, "正在生成");
  const failed = reduceStreamEvent(progress, {
    type: "slide_error",
    taskId,
    index: 1,
    message: "超时",
  });
  assert.equal(failed.status, "streaming");
  assert.deepEqual(failed.failedSlides, { 1: "超时" });
  const ordered = [ready(2), ready(1), ready(0)].reduce(reduceStreamEvent, failed);
  assert.deepEqual(ordered.readySlideIds, ["id0", "id1", "id2"]);
  assert.deepEqual(ordered.presentation?.slideTexts, ["标题0", "标题1", "标题2"]);
  assert.deepEqual(ordered.failedSlides, {});
  assert.equal(failed.failedSlides[1], "超时");
  assert.deepEqual(failed.presentation?.slides, []);
  assert.equal(reduceStreamEvent(ordered, ready(1)), ordered);
  const complete = reduceStreamEvent(ordered, {
    type: "complete",
    taskId,
    totalSlides: 3,
    succeeded: 3,
    failedIndexes: [],
  });
  assert.equal(complete.status, "completed");
  assert.equal(reduceStreamEvent(complete, { type: "error", taskId, message: "过期" }), complete);
});
test("跨任务事件隔离，致命错误保留就绪页，新任务清空状态", () => {
  assert.equal(reduceStreamEvent(init, { ...ready(1), taskId: "old" }), init);
  const error = reduceStreamEvent(reduceStreamEvent(init, ready(1)), {
    type: "error",
    taskId,
    message: "连接中断",
  });
  assert.equal(error.status, "error");
  assert.equal(error.error, "连接中断");
  assert.deepEqual(error.readySlideIds, ["id1"]);
  const next = reduceStreamEvent(error, { type: "init", taskId: "next", totalSlides: 1 });
  assert.deepEqual(next.readySlideIds, []);
  assert.equal(next.error, undefined);
  assert.equal(next.title, undefined);
  assert.equal(next.taskId, "next");
});
