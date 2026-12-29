import assert from "node:assert/strict";
import { test } from "node:test";
import { createEditorRuntime } from "../../src/editor/runtime.js";
import type { PptxChangeSource, UsePptxEditorOptions } from "../../src/index.js";
import {
  normalizeStreamPresentation,
  normalizeStreamSlide,
  parsePptx,
  releasePptxResources,
} from "../../src/index.js";

function page(slideId: string) {
  return { slideId, elements: [], note: slideId };
}
function setup(options: UsePptxEditorOptions = {}) {
  const initialPresentation = normalizeStreamPresentation({
    taskId: "a",
    slides: [page("a"), page("b")],
  });
  return createEditorRuntime({ initialPresentation, ...options });
}

test("流式追加覆盖撤销、重做和预览基线，保持当前页、文字会话和版本", () => {
  const sources: PptxChangeSource[] = [];
  const { read, commands: c } = setup({
    onPresentationChange: (_, meta) => sources.push(meta.source),
  });
  c.insertText({ left: 12, content: "<p>第一版</p>" });
  const [uid] = read().selectedIds;
  c.markSaved();
  c.startTextEdit(uid);
  c.appendStreamSlide(normalizeStreamSlide(page("first")), { index: 0 });
  assert.equal(read().editingElementId, uid);
  assert.equal(read().activeSlideId, "a");
  assert.equal(read().activeSlideIndex, 1);
  assert.equal(read().isDirty, false);
  c.finishTextEdit();
  c.undo();
  assert.equal(read().numSlides, 3);
  assert.equal(read().canRedo, true);
  c.appendStreamSlide(normalizeStreamSlide(page("last")));
  c.redo();
  assert.equal(read().numSlides, 4);
  assert.equal(read().isDirty, false);
  c.previewGeometry([{ uid, left: 42 }]);
  c.appendStreamSlide(normalizeStreamSlide(page("more")));
  assert.equal(read().isPreviewing, true);
  c.cancelPreview();
  assert.equal(read().activeSlide?.elements[0].left, 12);
  assert.equal(read().numSlides, 5);
  assert.deepEqual(sources, ["user", "stream", "undo", "stream", "redo", "stream"]);
});
test("loadPresentation 切换文稿时清理历史、变换、选区、剪贴板和保存版本", () => {
  const { read, commands: c } = setup();
  c.insertShape("rect");
  c.copy();
  c.markSaved();
  c.updateSlideNote("a", "改动");
  c.undo();
  const uid = read().activeSlide!.elements[0].uid;
  c.selectElements([uid]);
  c.previewGeometry([{ uid, top: 21 }]);
  c.loadPresentation(normalizeStreamPresentation({ taskId: "x", slides: [] }));
  assert.equal(read().activeSlide, undefined);
  assert.equal(read().isDirty, false);
  assert.equal(read().version, 0);
  assert.equal(read().savedVersion, 0);
  assert.equal(read().isPreviewing, false);
  assert.equal(read().canUndo, false);
  assert.equal(read().canRedo, false);
  assert.deepEqual(read().selectedIds, []);
  c.appendStreamSlide(normalizeStreamSlide(page("only")));
  c.paste();
  assert.equal(read().activeSlide?.elements.length, 0);
  c.insertText();
  assert.equal(read().version, 1);
  c.undo();
  assert.equal(read().activeSlideId, "only");
});
test("受控页索引仅发送切页请求，宿主确认后再切换", () => {
  const changes: number[] = [];
  const options = { slideIndex: 0, onSlideChange: (index: number) => changes.push(index) };
  const { commands, read, configure } = setup(options);
  commands.setActiveSlide("b");
  assert.deepEqual(changes, [1]);
  assert.equal(read().activeSlideId, "a");
  configure({ ...options, slideIndex: 1 });
  assert.equal(read().activeSlideId, "b");
  assert.deepEqual(changes, [1]);
});
test("预览多次仅提交一个版本，分组、剪贴板、图层和锁定命令保持同步", () => {
  const actions: string[] = [];
  const { commands: c, read } = setup({
    onTransformStart: () => actions.push("start"),
    onTransformEnd: () => actions.push("end"),
    onCommand: (cmd) => actions.push(cmd.type),
  });
  c.insertText({ left: 0 });
  const [uid] = read().selectedIds;
  c.previewGeometry([{ uid, left: 50 }]);
  c.previewGeometry([{ uid, left: 70 }]);
  assert.equal(read().version, 1);
  c.commitTransform();
  assert.equal(read().version, 2);
  assert.deepEqual(actions, ["INSERT_ELEMENTS", "start", "UPDATE_ELEMENTS_GEOMETRY", "end"]);
  c.undo();
  assert.equal(read().activeSlide?.elements[0].left, 0);
  c.redo();
  c.insertShape("ellipse", { left: 120 });
  const [shape] = read().selectedIds;
  c.selectElements([uid, shape]);
  c.alignElements("left");
  assert.deepEqual(
    read().selectedElements.map((item) => item.left),
    [70, 70],
  );
  c.groupSelected();
  const [group] = read().selectedIds;
  c.enterGroup(group);
  assert.equal(read().activeGroup?.uid, group);
  c.renameElement(uid, "文本");
  c.reorderElement(uid, 1);
  assert.equal(read().scopeElements[1].name, "文本");
  c.exitGroup();
  c.ungroup();
  assert.deepEqual(read().selectedIds, [shape, uid]);
  c.reorderZIndex("back", [uid]);
  assert.equal(read().scopeElements[0].uid, uid);
  c.setElementLocked(uid, true);
  c.startTextEdit(uid);
  assert.equal(read().editingElementId, null);
  c.selectElements([shape]);
  c.cut();
  assert.equal(read().scopeElements.length, 1);
  c.paste();
  c.duplicateSelected();
  assert.equal(read().scopeElements.length, 3);
  assert.equal(new Set(read().scopeElements.map((item) => item.uid)).size, 3);
});
test("页面增删、排序、AI 替换与独立序列化快照", () => {
  const { commands: c, read } = setup();
  c.addSlide(normalizeStreamSlide(page("c")), 1);
  c.duplicateSlide("c");
  const duplicate = read().activeSlideId!;
  c.reorderSlide(2, 0);
  assert.equal(read().activeSlideIndex, 0);
  c.deleteSlide(duplicate);
  c.updateSlideNote("a", "备注");
  c.updateSlideFill("a", { type: "color", value: "#345678" });
  c.replaceSlide("a", normalizeStreamSlide(page("replacement")));
  assert.equal(read().activeSlideId, "a");
  assert.equal(read().activeSlide?.note, "replacement");
  c.undo();
  const saved = c.serialize();
  assert.equal(saved.slides[0].note, "备注");
  assert.equal(saved.slides[0].fill?.value, "#345678");
  saved.slides.length = 0;
  assert.equal(read().numSlides, 3);
});
test("导出时取不可变快照，异步期间的修改与保存标记互不干扰", async (t) => {
  let name = "";
  const { commands: c, read } = setup({
    fileName: "报告",
    onExportSuccess: (result) => {
      name = result.fileName;
    },
  });
  c.insertText({ content: "<p>原始内容</p>" });
  const version = read().version;
  const pending = c.exportPptx();
  assert.equal(read().isExporting, true);
  c.insertText({ content: "<p>后续修改</p>" });
  const result = await pending;
  assert.equal(name, "报告.pptx");
  assert.equal(read().isExporting, false);
  assert.equal(read().savedVersion, 0);
  c.markSaved(version);
  assert.equal(read().isDirty, true);
  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  assert.equal(parsed.slideTexts[0], "原始内容");
});

test("下载失败触发错误回调并恢复导出状态", async (t) => {
  const failure = new Error("无法生成下载链接");
  t.mock.method(URL, "createObjectURL", () => {
    throw failure;
  });
  let reported: Error | undefined;
  const { commands, read } = setup({
    onExportError: (error) => {
      reported = error;
    },
  });
  await assert.rejects(commands.downloadPptx("report.pptx"), (error) => error === reported);
  assert.ok(reported instanceof Error);
  assert.equal(read().isExporting, false);
  assert.equal(read().version, 0);
});
