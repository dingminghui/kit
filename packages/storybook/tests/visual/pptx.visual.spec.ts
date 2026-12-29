import { expect, test } from "@playwright/test";
import {
  EDITOR_STORY_URL,
  READONLY_STORY_URL,
  findEditableTextTarget,
  openEditorSamplePage,
  openReadonlySamplePage,
  stabilizePage,
  waitForFontsAndImages,
} from "./helpers.js";

interface ReadonlyCase {
  name: string;
  file: string;
  slide: number;
  snapshot: string;
}

const READONLY_CASES: ReadonlyCase[] = [
  {
    name: "deck_final 首页",
    file: "deck_final.pptx",
    slide: 1,
    snapshot: "readonly-deck-final-p1.png",
  },
  {
    name: "deck_final 上下标页",
    file: "deck_final.pptx",
    slide: 3,
    snapshot: "readonly-deck-final-p3.png",
  },
  {
    name: "shapes-and-fills 首页",
    file: "shapes-and-fills.pptx",
    slide: 1,
    snapshot: "readonly-shapes-and-fills-p1.png",
  },
  {
    name: "shapes-and-fills 第 2 页",
    file: "shapes-and-fills.pptx",
    slide: 2,
    snapshot: "readonly-shapes-and-fills-p2.png",
  },
  {
    name: "患者病例 首页",
    file: "患者病例.pptx",
    slide: 1,
    snapshot: "readonly-patient-case-p1.png",
  },
  {
    name: "患者病例 图片页",
    file: "患者病例.pptx",
    slide: 2,
    snapshot: "readonly-patient-case-p2.png",
  },
  {
    name: "pg-62a3c68040d44f80 表格与上下标页",
    file: "pg-62a3c68040d44f80.pptx",
    slide: 5,
    snapshot: "readonly-pg-table-sub-p5.png",
  },
  {
    name: "NSCLC 病例 翻转元素页",
    file: "11.19邢士刚MET14跳突NSCLC病例分享-病例分享.pptx",
    slide: 12,
    snapshot: "readonly-nsclc-flip-p12.png",
  },
];

test.describe("PPTX 只读预览视觉回归", () => {
  for (const item of READONLY_CASES) {
    test(item.name, async ({ page }) => {
      await page.goto(READONLY_STORY_URL, { waitUntil: "domcontentloaded" });
      await stabilizePage(page);

      const slide = await openReadonlySamplePage(page, item.file, item.slide);
      await expect(slide).toHaveScreenshot(item.snapshot);
    });
  }
});

interface InlineEditCase {
  name: string;
  file: string;
  slide: number;
  snapshot: string;
}

const INLINE_EDIT_CASES: InlineEditCase[] = [
  {
    name: "deck_final 首页双击内联编辑对齐",
    file: "deck_final.pptx",
    slide: 1,
    snapshot: "editor-inline-deck-final-p1.png",
  },
  {
    name: "deck_final 上下标页双击内联编辑对齐",
    file: "deck_final.pptx",
    slide: 3,
    snapshot: "editor-inline-deck-final-p3.png",
  },
  {
    name: "患者病例 首页双击内联编辑对齐",
    file: "患者病例.pptx",
    slide: 1,
    snapshot: "editor-inline-patient-case-p1.png",
  },
];

test.describe("PPTX 编辑态内联排版一致性", () => {
  for (const item of INLINE_EDIT_CASES) {
    test(item.name, async ({ page }) => {
      await page.goto(EDITOR_STORY_URL, { waitUntil: "domcontentloaded" });
      await stabilizePage(page);

      const slide = await openEditorSamplePage(page, item.file, item.slide);
      const target = await findEditableTextTarget(page);

      await page.mouse.dblclick(
        target.viewportBox.x + target.viewportBox.width / 2,
        target.viewportBox.y + target.viewportBox.height / 2,
      );

      const inlineEditor = page.locator("[data-pptx-inline]");
      await expect(inlineEditor).toBeVisible();
      await expect(inlineEditor.locator(".ProseMirror")).toBeVisible();
      await waitForFontsAndImages(slide);

      const [inlineBox, slideBox, elementBox] = await Promise.all([
        inlineEditor.boundingBox(),
        slide.boundingBox(),
        page.locator(`[data-pptx-editor-canvas] [data-pptx-element="${target.uid}"]`).boundingBox(),
      ]);
      expect(inlineBox, "内联编辑容器应具备有效几何边界").not.toBeNull();
      expect(slideBox, "幻灯片容器应具备有效几何边界").not.toBeNull();
      expect(elementBox, "底层只读元素应具备有效几何边界").not.toBeNull();

      // 同帧比对内联编辑器与底层只读元素，确保位置与尺寸对齐
      expect(Math.abs(inlineBox!.x - elementBox!.x)).toBeLessThanOrEqual(2);
      expect(Math.abs(inlineBox!.y - elementBox!.y)).toBeLessThanOrEqual(2);
      expect(Math.abs(inlineBox!.width - elementBox!.width)).toBeLessThanOrEqual(2);
      expect(Math.abs(inlineBox!.height - elementBox!.height)).toBeLessThanOrEqual(2);

      // 跨状态比对相对幻灯片的坐标，确保双击前后缩放与排版不漂移
      const inlineRelX = inlineBox!.x - slideBox!.x;
      const inlineRelY = inlineBox!.y - slideBox!.y;
      expect(Math.abs(inlineRelX - target.slideRelativeBox.x)).toBeLessThanOrEqual(2);
      expect(Math.abs(inlineRelY - target.slideRelativeBox.y)).toBeLessThanOrEqual(2);

      // 截取整个画布容器（包含底层幻灯片与顶层内联编辑框），守护编辑态/只读态排版对齐
      const canvas = page.locator("[data-pptx-editor-canvas]");
      await expect(canvas).toHaveScreenshot(item.snapshot);
    });
  }
});
