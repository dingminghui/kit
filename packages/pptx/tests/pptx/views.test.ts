import assert from "node:assert/strict";
import { test } from "node:test";
import { act, createElement, createRef, StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import type { PptxEditorController, PptxViewerHandle, StreamSlide } from "../../src/index.js";
import { PptxEditorCanvas, PptxViewer, usePptxEditor, usePptxStream } from "../../src/index.js";

function slide(index: number): StreamSlide {
  return {
    slideId: "s" + index,
    elements: [
      {
        type: "text",
        id: "title",
        order: 0,
        top: 50,
        left: 50,
        width: 330,
        height: 120,
        content: "<p>甲乙丙" + index + "</p>",
      },
    ],
  };
}

test(
  "受控搜索翻页、外部格式条和后台流式追加保留 TipTap 选区",
  { skip: typeof document === "undefined" },
  async (t) => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const previous = Reflect.get(globalThis, "IS_REACT_ACT_ENVIRONMENT");
    Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
    t.after(async () => {
      await act(async () => root.unmount());
      host.remove();
      Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", previous);
    });
    let editor!: PptxEditorController;
    let stream!: ReturnType<typeof usePptxStream>;
    const viewer = createRef<PptxViewerHandle>();
    function Host() {
      editor = usePptxEditor();
      stream = usePptxStream({ editor });
      const [page, setPage] = useState(1);
      return createElement(
        "div",
        null,
        createElement(
          "button",
          { "data-pptx-keep-text-edit": "", onClick: editor.toggleBold },
          "加粗",
        ),
        createElement("button", null, "退出"),
        createElement(PptxEditorCanvas, { editor, scale: 1 }),
        createElement(PptxViewer, {
          viewerRef: viewer,
          presentation: editor.presentation,
          viewMode: "single",
          slide: page,
          onSlideChange: setPage,
          searchQuery: "乙",
        }),
      );
    }
    await act(async () => root.render(createElement(StrictMode, null, createElement(Host))));
    const taskId = "a";
    const ready = (index: number) =>
      stream.pushEvent({ type: "slide_ready", taskId, index, slide: slide(index) });
    await act(async () => stream.pushEvent({ type: "init", taskId, totalSlides: 2 }));
    assert.equal(host.querySelector("[data-pptx-editor-canvas]")?.childElementCount, 0);
    await act(async () => ready(0));
    await act(async () => editor.startTextEdit("s0/0"));
    const instance = editor.activeTextEditor;
    assert.ok(instance);
    const [bold, exit] = host.querySelectorAll("button");
    await act(async () => {
      instance.commands.setTextSelection({ from: 1, to: 2 });
      bold.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
      bold.focus();
      bold.click();
      editor.toggleItalic();
      editor.toggleUnderline();
      editor.toggleStrike();
      editor.setFontSize(26);
      editor.setFontFamily("Arial");
      editor.setTextAlign("center");
      editor.setTextColor("#008800");
      editor.setTextHighlight("#ffff00");
    });
    assert.deepEqual(editor.textFormat, {
      bold: true,
      italic: true,
      underline: true,
      strike: true,
      fontFamily: "Arial",
      fontSize: 26,
      color: "#008800",
      highlight: "#ffff00",
      align: "center",
    });
    await act(async () => ready(1));
    assert.equal(editor.activeTextEditor, instance);
    assert.equal(editor.version, 0);
    await act(async () => exit.focus());
    assert.equal(editor.version, 1);
    assert.equal(editor.activeTextEditor, null);
    await act(async () => editor.undo());
    assert.equal(editor.numSlides, 2);
    assert.equal(editor.isDirty, false);
    await act(async () => viewer.current?.searchNext());
    assert.equal(host.querySelector("[data-pptx-viewer]")?.getAttribute("data-slide"), "2");
    assert.equal(host.querySelector("mark[data-active]")?.textContent, "乙");
    await act(async () => viewer.current?.clearSearch());
    assert.equal(host.querySelectorAll("mark").length, 0);
  },
);
