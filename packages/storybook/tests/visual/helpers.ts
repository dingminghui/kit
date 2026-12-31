import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";

export const READONLY_STORY_URL =
  "/iframe.html?id=packages-pptx--readonly-workbench&viewMode=story";
export const EDITOR_STORY_URL =
  "/iframe.html?id=packages-pptx-kit-pptx-editor--controlled-editor-workbench&viewMode=story";

/** 禁用动画与输入光标闪烁，避免内联编辑截图产生非确定性像素抖动 */
export async function stabilizePage(page: Page) {
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation-duration: 0s !important;
        animation-delay: 0s !important;
        transition-duration: 0s !important;
        transition-delay: 0s !important;
        caret-color: transparent !important;
      }
    `,
  });
}

export async function waitForFontsAndImages(slide: Locator) {
  await slide.waitFor({ state: "visible", timeout: 30_000 });
  await slide.evaluate(async (root) => {
    if (document.fonts) {
      await document.fonts.ready;
    }
    const images = Array.from(root.querySelectorAll("img"));
    await Promise.all(
      images.map(async (img) => {
        if (!img.complete) {
          await new Promise<void>((resolve) => {
            const done = () => resolve();
            img.addEventListener("load", done, { once: true });
            img.addEventListener("error", done, { once: true });
          });
        }
        if (typeof img.decode === "function") {
          try {
            await img.decode();
          } catch {
            // 部分损坏或占位图 decode 可能抛错，交由后续截图捕获异常表现
          }
        }
      }),
    );
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
  });
}

export async function selectSample(page: Page, sampleFile: string) {
  const picker = page.getByLabel("选择样例");
  await picker.waitFor({ state: "visible", timeout: 30_000 });
  const current = await picker.inputValue();
  if (current !== sampleFile) {
    await picker.selectOption(sampleFile);
  }
}

export async function waitForReadonlySlide(page: Page, slideNumber: number) {
  const status = page.locator('[role="status"]');
  if ((await status.count()) > 0) {
    await status.waitFor({ state: "detached", timeout: 30_000 });
  }
  const slide = page.locator(`[data-pptx-viewer] [data-pptx-slide="${slideNumber}"]`);
  await waitForFontsAndImages(slide);
  return slide;
}

export async function openReadonlySamplePage(page: Page, sampleFile: string, slideNumber: number) {
  await selectSample(page, sampleFile);
  await waitForReadonlySlide(page, 1);

  if (slideNumber > 1) {
    const thumb = page.getByRole("button", { name: `第 ${slideNumber} 页`, exact: true });
    await thumb.click();
  }

  return waitForReadonlySlide(page, slideNumber);
}

export async function waitForEditorSlide(page: Page, slideNumber: number) {
  const slide = page.locator(`[data-pptx-editor-canvas] [data-pptx-slide="${slideNumber}"]`);
  await waitForFontsAndImages(slide);
  return slide;
}

export async function openEditorSamplePage(page: Page, sampleFile: string, slideNumber: number) {
  await selectSample(page, sampleFile);
  await waitForEditorSlide(page, 1);

  if (slideNumber > 1) {
    const thumb = page.getByRole("button", { name: `第 ${slideNumber} 页`, exact: true });
    await thumb.click();
  }

  return waitForEditorSlide(page, slideNumber);
}

export interface EditableTextTarget {
  uid: string;
  /** 相对视口的点击坐标（用于双击触发编辑） */
  viewportBox: { x: number; y: number; width: number; height: number };
  /** 相对 [data-pptx-slide] 的归一化坐标（不受工具栏换行高度变化影响） */
  slideRelativeBox: { x: number; y: number; width: number; height: number };
}

/** 挑选当前页首个可见且面积充足的非锁定文本元素，避免点中过小装饰文本 */
export async function findEditableTextTarget(
  page: Page,
  textMatch = "",
): Promise<EditableTextTarget> {
  const target = await page.evaluate((match) => {
    const canvas = document.querySelector("[data-pptx-editor-canvas]");
    const slide = canvas?.querySelector<HTMLElement>("[data-pptx-slide]");
    if (!canvas || !slide) return null;
    const slideRect = slide.getBoundingClientRect();

    const selectableUids = new Set(
      Array.from(canvas.querySelectorAll<HTMLElement>("[data-pptx-uid][data-pptx-selectable]"))
        .map((node) => node.getAttribute("data-pptx-uid"))
        .filter((uid): uid is string => Boolean(uid)),
    );

    const elements = Array.from(canvas.querySelectorAll<HTMLElement>("[data-pptx-element]"));
    for (const el of elements) {
      const uid = el.getAttribute("data-pptx-element");
      if (!uid || !selectableUids.has(uid)) continue;
      if (!el.querySelector("[data-pptx-text]")) continue;
      // 跳过表格等复合容器，仅选取可直接进入内联文本编辑的文本块
      if (el.querySelector("table")) continue;
      const text = (el.textContent ?? "").trim();
      if (text.length < 4 || (match && !text.includes(match))) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 80 || rect.height < 20) continue;
      return {
        uid,
        viewportBox: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        slideRelativeBox: {
          x: rect.x - slideRect.x,
          y: rect.y - slideRect.y,
          width: rect.width,
          height: rect.height,
        },
      };
    }
    return null;
  }, textMatch);

  expect(target, "当前页未找到可进入内联编辑的文本元素").not.toBeNull();
  return target!;
}
