import { Editor, getSchema } from "@tiptap/react";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { EditorCommand, ShapeKind } from "../../src/types.js";
import { createEditorState, reduceEditor } from "../../src/utils/history.js";
import {
  blankSlide,
  createImage,
  createShape,
  createTextBox,
  dropIndex,
} from "../../src/utils/insert.js";
import { formattedContent, textOptions } from "../../src/utils/richText.js";
import { patchRichTextHtml } from "../../src/utils/richTextPatch.js";

const size = { width: 960, height: 540 };
function setup() {
  let state = createEditorState({
    slides: [blankSlide()],
    size,
    themeColors: [],
    usedFonts: [],
    slideTexts: [""],
  });
  const { slideId } = state.presentation.slides[0];
  function commit(command: EditorCommand) {
    state = reduceEditor(state, { type: "commit", command });
    return state.presentation;
  }
  return { slideId, commit, read: () => state };
}

test("文本框和五种形状居中插入，分配独立标识并更新索引", () => {
  const { slideId, commit, read } = setup();
  const kinds: ShapeKind[] = ["rect", "roundRect", "ellipse", "triangle", "rightArrow"];
  const shapes = kinds.map((kind) => createShape(size, kind, "currentColor"));
  assert.deepEqual(
    shapes.map((item) => item.shapType),
    kinds,
  );
  for (const item of [createTextBox(size), ...shapes]) {
    assert.equal(item.left * 2 + item.width, size.width);
    assert.equal(item.top * 2 + item.height, size.height);
    commit({ type: "INSERT_ELEMENTS", slideId, elements: [item] });
  }
  const { slides, slideTexts } = read().presentation;
  assert.equal(new Set(slides[0].elements.map((item) => item.uid)).size, 6);
  assert.equal(slideTexts[0], "双击编辑文本");
  assert.equal(read().past.length, 6);
});

test("按图片原始比例限制插入尺寸，替换并撤销后恢复原资源", () => {
  const { slideId, commit, read } = setup();
  for (const [width, height] of [
    [20, 40],
    [1800, 640],
    [360, 2400],
  ]) {
    const image = createImage(size, { width, height, url: "blob:original" });
    assert.ok(image.width <= Math.min(width, size.width * 0.7));
    assert.ok(image.height <= Math.min(height, size.height * 0.7));
    assert.ok(Math.abs(image.width / image.height - width / height) < 1e-8);
    assert.equal(image.left * 2 + image.width, size.width);
    const doc = commit({ type: "INSERT_ELEMENTS", slideId, elements: [image] });
    const item = doc.slides[0].elements.at(-1)!;
    commit({
      type: "UPDATE_ELEMENT_PROPS",
      slideId,
      uid: item.uid,
      props: { blob: "blob:replacement", isFlipH: true },
    });
    const before = reduceEditor(read(), { type: "undo" });
    assert.equal(before.presentation, doc);
    assert.ok(item.type === "image" && item.blob === "blob:original");
  }
});

test("拖到首尾与原位置时按插入线修正索引，仅剩一页时禁止删除", () => {
  const { slideId, commit, read } = setup();
  commit({ type: "DELETE_SLIDE", slideId });
  assert.equal(read().past.length, 0);
  commit({ type: "INSERT_ELEMENTS", slideId, elements: [createTextBox(size)] });
  commit({ type: "ADD_SLIDE", slide: blankSlide(), index: 1 });
  const duplicate = commit({ type: "DUPLICATE_SLIDE", slideId }).slides[1];
  assert.notEqual(duplicate.slideId, slideId);
  assert.equal(dropIndex(1, 1), 1);
  assert.equal(dropIndex(1, 2), 1);
  const moved = commit({ type: "REORDER_SLIDE", slideId, index: dropIndex(0, 3) });
  assert.equal(moved.slides[2].slideId, slideId);
  assert.equal(moved.slideTexts[1], "");
  const restored = commit({ type: "REORDER_SLIDE", slideId, index: dropIndex(2, 0) });
  assert.equal(restored.slides[0].slideId, slideId);
  assert.equal(commit({ type: "DELETE_SLIDE", slideId: duplicate.slideId }).slides.length, 2);
});

test("文字扩展支持指定格式，写回前清除不安全属性和外部资源", () => {
  const schema = getSchema(textOptions("").extensions);
  for (const name of ["bold", "italic", "strike", "underline", "textStyle"])
    assert.ok(schema.marks[name]);
  for (const name of ["orderedList", "bulletList", "listItem"]) assert.ok(schema.nodes[name]);
  const content = formattedContent({
    getHTML: () => '<p onclick="danger()">内容<img src="x"></p><script>danger()</script>',
  });
  assert.doesNotMatch(content, /danger|onclick|img|script/);
  assert.match(content, /内容/);
});

test(
  "TipTap 只修改选区，保留段落缩进，净化后单次提交并可撤销",
  { skip: typeof document === "undefined" },
  () => {
    const { commit, slideId, read } = setup();
    const item = createTextBox(size);
    item.content = '<p style="text-indent: 6pt; margin-top: 3pt;">甲乙丙</p>';
    const initial = commit({ type: "INSERT_ELEMENTS", slideId, elements: [item] });
    const editor = new Editor(textOptions(item.content));
    try {
      editor
        .chain()
        .setTextSelection({ from: 1, to: 2 })
        .toggleBold()
        .toggleUnderline()
        .setColor("red")
        .setFontSize("28px")
        .run();
      editor.chain().setTextAlign("center").toggleOrderedList().run();
      const content = formattedContent(editor);
      assert.match(content, /strong/);
      assert.match(content, /乙丙/);
      assert.match(content, /text-indent:\s*6px/);
      assert.match(content, /margin-top:\s*3px/);
      assert.match(content, /font-size:\s*28px/);
      assert.match(content, /<ol/);
      assert.doesNotMatch(content, /contenteditable|ProseMirror/);
      const doc = commit({
        type: "UPDATE_ELEMENT_PROPS",
        slideId,
        uid: initial.slides[0].elements[0].uid,
        props: { content },
      });
      assert.deepEqual(doc.slideTexts, ["甲乙丙"]);
      assert.equal(reduceEditor(read(), { type: "undo" }).presentation, initial);
    } finally {
      editor.destroy();
    }
  },
);

test("非编辑态批量格式补丁支持行距、对齐、字号、字色、字间距与加粗", () => {
  const input = '<p><span style="font-size: 14px; color: #333">第一段</span></p><p>第二段</p>';
  const patched = patchRichTextHtml(input, {
    align: "center",
    lineHeight: 1.5,
    fontSize: 24,
    color: "#ff0000",
    letterSpacing: 2,
    bold: true,
  });
  assert.match(patched, /text-align:\s*center/);
  assert.match(patched, /line-height:\s*1\.5/);
  assert.match(patched, /font-size:\s*24px/);
  assert.match(patched, /color:\s*#ff0000/);
  assert.match(patched, /letter-spacing:\s*2px/);
  assert.match(patched, /font-weight:\s*bold/);
  assert.match(patched, /第一段/);
  assert.match(patched, /第二段/);
});

test("文字扩展包含上下标与链接标记", () => {
  const schema = getSchema(textOptions("").extensions);
  assert.ok(schema.marks.pptxSubscript);
  assert.ok(schema.marks.pptxSuperscript);
  assert.ok(schema.marks.link);
});
