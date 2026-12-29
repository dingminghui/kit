import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as pptx from "../../src/index.js";

const presentation = pptx.normalizeStreamPresentation({
  taskId: "test",
  slides: ["a", "b"].map((slideId) => ({ slideId, elements: [] })),
});

test("入口公开三层 API，空画布不注入占位文案，单页与预览的尺寸、页码和宿主样式正确", () => {
  assert.equal(pptx.PPTX_KEEP_TEXT_EDIT_ATTR, "data-pptx-keep-text-edit");
  assert.equal(typeof pptx.downloadPptx, "function");
  assert.equal(typeof pptx.exportPptx, "function");
  assert.equal(typeof pptx.usePptxDocument, "function");
  function Host() {
    const editor = pptx.usePptxEditor();
    assert.equal(editor.activeSlide, undefined);
    assert.equal(editor.editingElementId, null);
    assert.equal(editor.isDirty, false);
    return createElement(pptx.PptxEditorCanvas, { editor, className: "host" });
  }
  const empty = renderToStaticMarkup(createElement(Host));
  assert.match(empty, /class="host"/);
  assert.doesNotMatch(empty, /加载|loading|<button|data-pptx-slide=/);
  const viewer = renderToStaticMarkup(
    createElement(pptx.PptxViewer, { presentation, viewMode: "single", slide: 2, scale: 0.5 }),
  );
  assert.match(viewer, /data-pptx-slide="2"/);
  assert.match(viewer, /data-pptx-slide-id="b"/);
  assert.match(viewer, /width:360px/);
  assert.doesNotMatch(viewer, /data-pptx-slide="1"|class=|<button/);
  const continuous = renderToStaticMarkup(createElement(pptx.PptxViewer, { presentation }));
  assert.equal(continuous.match(/data-pptx-slide=/g)?.length, 2);
  const slide = renderToStaticMarkup(
    createElement(pptx.PptxSlide, {
      slide: presentation.slides[0],
      size: presentation.size,
      className: "thumb",
      scale: 0.25,
      style: { margin: 3 },
    }),
  );
  assert.match(slide, /width:180px/);
  assert.match(slide, /margin:3px/);
  assert.match(slide, /class="thumb"/);
});

test("连续推送 SSE 的同步回调只交付一次就绪页，并可重置", () => {
  let stream: ReturnType<typeof pptx.usePptxStream> | undefined;
  const calls: string[] = [];
  function Host() {
    stream = pptx.usePptxStream({
      editor: {
        loadPresentation(doc) {
          calls.push("init:" + doc.slides.length);
        },
        appendStreamSlide(slide, options) {
          calls.push("append:" + slide.slideId + ":" + options?.index);
        },
      },
      onEvent: (event) => calls.push(event.type),
      onSlideReady: (slide, index) => calls.push(slide.slideId + ":" + index),
      onSlideError: (index, message) => calls.push(index + message),
      onComplete: (_, state) => calls.push(state.status),
      onError: (message) => calls.push(message),
    });
    return null;
  }
  renderToStaticMarkup(createElement(Host));
  assert.ok(stream);
  const taskId = "x";
  const { pushEvent, reset } = stream;
  pushEvent({ type: "init", taskId, totalSlides: 2 });
  pushEvent({ type: "slide_error", taskId, index: 0, message: "失败" });
  const event = {
    type: "slide_ready",
    taskId,
    index: 1,
    slide: { slideId: "s", elements: [] },
  } as const;
  pushEvent({ ...event, slide: { ...event.slide, elements: [] } });
  pushEvent({ ...event, slide: { ...event.slide, elements: [] } });
  pushEvent({ type: "complete", taskId, totalSlides: 2, succeeded: 1, failedIndexes: [0] });
  reset();
  pushEvent({ type: "error", taskId: "new", message: "异常" });
  assert.deepEqual(calls, [
    "init",
    "init:0",
    "slide_error",
    "0失败",
    "slide_ready",
    "append:s:0",
    "s:1",
    "slide_ready",
    "complete",
    "completed",
    "error",
    "异常",
  ]);
});
