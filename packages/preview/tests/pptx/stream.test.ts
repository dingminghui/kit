import assert from "node:assert/strict";
import { test } from "node:test";
import { imageSource } from "../../src/pptx/utils/fill.js";
import { doubleClickTarget, hitTest, resolveHit } from "../../src/pptx/utils/gestures.js";
import { groupScope } from "../../src/pptx/utils/group.js";
import { createPptxStore } from "../../src/pptx/utils/history.js";
import type { StreamPresentation, StreamSlide } from "../../src/pptx/utils/stream.js";
import {
  DEFAULT_STREAM_SLIDE_SIZE,
  normalizeStreamPresentation,
  normalizeStreamSlide,
} from "../../src/pptx/utils/stream.js";

function sampleSlide(slideId: string, title: string): StreamSlide {
  return {
    slideId,
    title,
    note: "参考文献:\n[1] NEJM 2024.",
    elements: [
      {
        type: "image",
        id: `bg-${slideId}`,
        name: "背景底图",
        role: "background",
        locked: true,
        order: 0,
        left: 0,
        top: 0,
        width: 720,
        height: 405,
        url: "https://cdn.example.com/ppt/bg.png",
      },
      {
        type: "text",
        id: `title-${slideId}`,
        name: "页面标题",
        order: 1,
        left: 40,
        top: 24,
        width: 400,
        height: 40,
        align: "left",
        runs: [
          {
            text: title,
            color: "#0066CC",
            fontSize: 24,
            fontFamily: "Microsoft YaHei",
            bold: true,
          },
        ],
      },
    ],
  };
}

test("流式协议转换保留 slideId、锁定元信息、远程图片与转义富文本", () => {
  const input: StreamPresentation = {
    taskId: "task-1",
    themeColors: ["#0066CC", "#FF6B35"],
    slides: [sampleSlide("slide-0", "病例 <A&B> 汇报")],
  };
  const doc = normalizeStreamPresentation(input);
  assert.deepEqual(doc.size, DEFAULT_STREAM_SLIDE_SIZE);
  assert.equal(doc.slides.length, 1);
  assert.equal(doc.slides[0].slideId, "slide-0");
  assert.equal(doc.slides[0].note, "参考文献:\n[1] NEJM 2024.");

  const [bg, title] = doc.slides[0].elements;
  assert.equal(bg.type, "image");
  assert.equal(bg.locked, true);
  assert.equal(bg.name, "背景底图");
  assert.equal(bg.blob, "https://cdn.example.com/ppt/bg.png");

  assert.equal(title.type, "text");
  assert.match(title.content, /病例 &lt;A&amp;B&gt; 汇报/);
  assert.match(title.content, /font-weight: bold/);
  assert.equal(doc.slideTexts[0], "病例 <A&B> 汇报");
});

test("appendSlide 后台流式追加不污染撤销栈与脏状态，且预览取消时不丢页", () => {
  const doc = normalizeStreamPresentation({
    taskId: "task-2",
    slides: [sampleSlide("slide-0", "第 1 页")],
  });
  const store = createPptxStore(doc);

  store.getState().appendSlide(normalizeStreamSlide(sampleSlide("slide-1", "第 2 页")));
  assert.equal(store.getState().presentation.slides.length, 2);
  assert.equal(store.getState().presentation.slides[1].slideId, "slide-1");
  assert.equal(store.getState().version, 0);
  assert.equal(store.getState().savedVersion, 0);
  assert.equal(store.temporal.getState().pastStates.length, 0);

  // 同 slideId 幂等更新
  store.getState().appendSlide(normalizeStreamSlide(sampleSlide("slide-1", "第 2 页更新")));
  assert.equal(store.getState().presentation.slides.length, 2);
  assert.equal(store.getState().presentation.slideTexts[1], "第 2 页更新");

  // 正在拖拽预览时到达第 3 页，取消预览不应丢失第 3 页
  const textUid = store.getState().presentation.slides[0].elements[1].uid;
  store.getState().previewCommand({
    type: "UPDATE_ELEMENTS_GEOMETRY",
    slideId: "slide-0",
    updates: [{ uid: textUid, left: 100 }],
  });
  store.getState().appendSlide(normalizeStreamSlide(sampleSlide("slide-2", "第 3 页")));
  store.getState().cancelPreview();
  assert.equal(store.getState().presentation.slides.length, 3);
  assert.equal(store.getState().presentation.slides[0].elements[1].left, 40);
});

test("REPLACE_SLIDE 支持单页热替换与撤销重做", () => {
  const doc = normalizeStreamPresentation({
    taskId: "task-3",
    slides: [sampleSlide("slide-0", "旧标题"), sampleSlide("slide-1", "第二页")],
  });
  const store = createPptxStore(doc);

  store.getState().commitCommand({
    type: "REPLACE_SLIDE",
    slideId: "slide-0",
    slide: normalizeStreamSlide(sampleSlide("slide-0", "AI 重生成新标题")),
  });

  assert.equal(store.getState().presentation.slides[0].slideId, "slide-0");
  assert.equal(store.getState().presentation.slideTexts[0], "AI 重生成新标题");
  assert.equal(store.getState().presentation.slideTexts[1], "第二页");

  store.temporal.getState().undo();
  assert.equal(store.getState().presentation.slideTexts[0], "旧标题");

  store.temporal.getState().redo();
  assert.equal(store.getState().presentation.slideTexts[0], "AI 重生成新标题");
});

test("锁定图层在画布点击与双击时被跳过，解锁后可正常选中", () => {
  const doc = normalizeStreamPresentation({
    taskId: "task-4",
    slides: [sampleSlide("slide-0", "标题")],
  });
  const store = createPptxStore(doc);
  const slide = store.getState().presentation.slides[0];
  const scope = groupScope(slide.elements, []);

  // 点击背景底图空白区域（不在标题框内）应穿透忽略
  assert.equal(hitTest(slide.elements, { x: 600, y: 350 }, 1), undefined);
  assert.equal(resolveHit(slide.elements, scope, { x: 600, y: 350 }, 1, false).item, undefined);
  assert.equal(doubleClickTarget(slide.elements, scope, { x: 600, y: 350 }, 1), undefined);

  // 点击未锁定的标题框正常命中
  const titleHit = hitTest(slide.elements, { x: 80, y: 40 }, 1);
  assert.equal(titleHit?.type, "text");

  // 通过命令解锁背景底图后可以命中
  const bgUid = slide.elements[0].uid;
  store.getState().commitCommand({
    type: "SET_ELEMENT_LOCKED",
    slideId: "slide-0",
    uid: bgUid,
    locked: false,
  });
  const unlockedSlide = store.getState().presentation.slides[0];
  assert.equal(hitTest(unlockedSlide.elements, { x: 600, y: 350 }, 1)?.uid, bgUid);
});

test("imageSource 放行安全的远程与本地图片地址并拦截不安全协议", () => {
  assert.equal(imageSource("https://oss.example.com/a.png"), "https://oss.example.com/a.png");
  assert.equal(imageSource("http://localhost:8000/a.png"), "http://localhost:8000/a.png");
  assert.equal(imageSource("/assets/bg.png"), "/assets/bg.png");
  assert.equal(imageSource("blob:https://app.test/123"), "blob:https://app.test/123");
  assert.equal(imageSource("", "data:image/png;base64,AAA="), "data:image/png;base64,AAA=");
  assert.equal(imageSource("javascript:alert(1)"), undefined);
  assert.equal(imageSource("//evil.example.com/a.png"), undefined);
});
