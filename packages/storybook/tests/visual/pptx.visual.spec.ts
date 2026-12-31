import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import fs from "node:fs";
import {
  EDITOR_STORY_URL,
  READONLY_STORY_URL,
  findEditableTextTarget,
  openEditorSamplePage,
  openReadonlySamplePage,
  stabilizePage,
  waitForFontsAndImages,
} from "./helpers.js";

const showcase = "kit-pptx-feature-showcase.pptx";
const original = "pg-3b1c70f630974227.pptx";

const READONLY_CASES = [
  ...Array.from({ length: 12 }, (_, index) => ({
    name: `综合演示第 ${index + 1} 页`,
    file: showcase,
    slide: index + 1,
    snapshot: `readonly-showcase-p${index + 1}.png`,
  })),
  { name: "原始样例首页", file: original, slide: 1, snapshot: "readonly-pg-3b1c-p1.png" },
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

const INLINE_EDIT_CASES = [
  {
    name: "综合演示封面双击编辑",
    file: showcase,
    slide: 1,
    snapshot: "editor-inline-showcase-p1.png",
  },
  {
    name: "上下标双击编辑",
    file: showcase,
    slide: 2,
    textMatch: "E = mc",
    snapshot: "editor-inline-showcase-p2.png",
  },
  {
    name: "原始样例首页双击编辑",
    file: original,
    slide: 1,
    snapshot: "editor-inline-pg-3b1c-p1.png",
  },
];

test.describe("PPTX 编辑态内联排版一致性", () => {
  for (const item of INLINE_EDIT_CASES) {
    test(item.name, async ({ page }) => {
      await page.goto(EDITOR_STORY_URL, { waitUntil: "domcontentloaded" });
      await stabilizePage(page);

      const slide = await openEditorSamplePage(page, item.file, item.slide);
      const target = await findEditableTextTarget(page, item.textMatch);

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

  test("综合演示第 9 页组合内大标题穿透编辑行距零跳动与字体映射去重", async ({ page }) => {
    await page.goto(EDITOR_STORY_URL, { waitUntil: "domcontentloaded" });
    await stabilizePage(page);

    const slide = await openEditorSamplePage(page, showcase, 9);

    // 校验文档级 @font-face 引用计数去重（多页缩略图 + 主画布仅挂载 1 份 <style>）
    await expect(page.locator("style[data-pptx-font-map]")).toHaveCount(1);

    const titleParagraph = slide
      .locator("[data-pptx-text] p")
      .filter({ hasText: "潮汐观测站" })
      .first();
    await expect(titleParagraph).toBeVisible();
    const readonlyBox = await titleParagraph.boundingBox();
    expect(readonlyBox, "只读态大标题段落应具备有效边界").not.toBeNull();

    // 使用 Meta/Ctrl + 双击一步穿透外层组合进入大标题内联编辑
    const modifier = process.platform === "darwin" ? "Meta" : "Control";
    await page.keyboard.down(modifier);
    await page.mouse.dblclick(
      readonlyBox!.x + readonlyBox!.width / 2,
      readonlyBox!.y + readonlyBox!.height / 2,
    );
    await page.keyboard.up(modifier);

    const inlineEditor = page.locator("[data-pptx-inline]");
    await expect(inlineEditor).toBeVisible();
    const editParagraph = inlineEditor.locator(".ProseMirror p").first();
    await expect(editParagraph).toBeVisible();
    await waitForFontsAndImages(slide);

    const editBox = await editParagraph.boundingBox();
    expect(editBox, "编辑态大标题段落应具备有效边界").not.toBeNull();
    // 守护只读态与编辑态行高口径一致，防止 12px strut 撑高行框
    expect(Math.abs(editBox!.height - readonlyBox!.height)).toBeLessThanOrEqual(4);

    const canvas = page.locator("[data-pptx-editor-canvas]");
    await expect(canvas).toHaveScreenshot("editor-inline-showcase-p9.png");

    // 退出编辑后切换关闭字体替身映射，校验 <style> 清理归零
    await page.keyboard.press("Escape");
    const fontToggle = page.getByRole("button", { name: "字体替身映射" });
    await expect(fontToggle).toHaveAttribute("aria-pressed", "true");
    await fontToggle.click();
    await expect(fontToggle).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("style[data-pptx-font-map]")).toHaveCount(0);
  });
});

async function exportAndReopen(page: Page) {
  // 触发导出并读取真实下载的 .pptx 二进制
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "导出 .pptx" }).click(),
  ]);
  const downloadPath = await download.path();
  expect(downloadPath, "导出应生成可读取的本地文件").not.toBeNull();
  const exportedBytes = fs.readFileSync(downloadPath!);
  expect(exportedBytes.byteLength).toBeGreaterThan(1024);

  // 将导出结果注入只读预览页重新解析并渲染，验证无损回读
  await page.route(`**/samples/pptx/${encodeURIComponent(showcase)}`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      body: exportedBytes,
    }),
  );

  await page.goto(READONLY_STORY_URL, { waitUntil: "domcontentloaded" });
  await stabilizePage(page);

  return openReadonlySamplePage(page, showcase, 1);
}

test.describe("PPTX 导入 → 编辑 → 导出 → 再渲染 Round-trip 校验", () => {
  test("插入气泡图后导出并重新渲染保留图表标题与数值标签", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(EDITOR_STORY_URL, { waitUntil: "domcontentloaded" });
    await stabilizePage(page);
    const slide = await openEditorSamplePage(page, showcase, 1);

    await page.getByRole("button", { name: "插入图表", exact: true }).click();
    await page.getByRole("button", { name: "插入气泡图" }).click();
    const title = "季度客户增长分布";
    const field = page.getByRole("textbox", { name: "图表标题" });
    await field.fill(title);
    await field.press("Enter");
    await page.getByLabel("图例位置").selectOption("r");
    const y = page.getByLabel("系列 1 第 1 行纵坐标");
    await y.fill("37");
    await y.blur();
    await page.getByLabel("显示数值", { exact: true }).check();

    const chartSvg = `[role="img"][aria-label="图表，${title}"] svg`;
    await expect(slide.locator(chartSvg).getByText("37", { exact: true })).toBeVisible();
    const reloadedSlide = await exportAndReopen(page);
    const svg = reloadedSlide.locator(chartSvg);
    await expect(svg).toBeVisible();
    await expect(svg.getByText(title, { exact: true })).toBeVisible();
    await expect(svg.getByText("37", { exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("编辑填充与阴影后导出并通过只读预览重新渲染保持一致", async ({ page }) => {
    await page.goto(EDITOR_STORY_URL, { waitUntil: "domcontentloaded" });
    await stabilizePage(page);

    await openEditorSamplePage(page, showcase, 1);

    // 选中首个可编辑文本框并通过属性面板修改为渐变填充并开启阴影
    const target = await findEditableTextTarget(page);
    await page.mouse.click(
      target.viewportBox.x + target.viewportBox.width / 2,
      target.viewportBox.y + target.viewportBox.height / 2,
    );

    const fillMode = page.getByLabel("填充类型");
    await expect(fillMode).toBeVisible();
    await fillMode.selectOption("gradient");

    const shadowToggle = page.getByLabel("启用阴影");
    await expect(shadowToggle).toBeVisible();
    if (!(await shadowToggle.isChecked())) {
      await shadowToggle.check();
    }

    const reloadedSlide = await exportAndReopen(page);
    // 校验页数完整且编辑后的渐变与阴影已在再渲染页面生效
    await expect(page.getByRole("button", { name: "第 12 页", exact: true })).toBeVisible();
    const hasEditedStyle = await reloadedSlide.evaluate((root) => {
      const html = root.innerHTML;
      const hasGradient =
        html.includes("linear-gradient") || Boolean(root.querySelector("linearGradient"));
      const hasShadow = html.includes("box-shadow") || html.includes("drop-shadow");
      return hasGradient && hasShadow;
    });
    expect(hasEditedStyle, "导出后再渲染的页面应保留编辑后的渐变填充与阴影").toBe(true);
  });
});
