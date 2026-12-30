import assert from "node:assert/strict";
import { test } from "node:test";
import { acquireFontMapStyle } from "../../src/hooks/usePptxFontStyle.js";
import type { PptxSlideData } from "../../src/types.js";
import { resolveExportFonts } from "../../src/utils/export/fonts.js";
import {
  buildFontMapCss,
  collectPresentationFonts,
  createPptxFontMap,
  DEFAULT_PPTX_FONT_MAP,
  detectMissingFonts,
  parseFontFamilyList,
  resolveFontFamily,
} from "../../src/utils/fonts.js";
import { htmlToRuns } from "../../src/utils/htmlToRuns.js";

test("parseFontFamilyList 去引号、去空白并大小写不敏感去重", () => {
  assert.deepEqual(
    parseFontFamilyList(`"PingFang SC", 'Microsoft YaHei', pingfang sc, sans-serif, `),
    ["PingFang SC", "Microsoft YaHei", "sans-serif"],
  );
});

test("resolveFontFamily 在保留原字体名的前提下追加替代字体链", () => {
  const resolved = resolveFontFamily("Calibri, Arial, sans-serif", {
    Calibri: '"Helvetica Neue", Arial, sans-serif',
  });
  assert.equal(resolved, '"Calibri", "Helvetica Neue", "Arial", sans-serif');
});

test("buildFontMapCss 生成 local() 与 WebFont url() @font-face 并过滤危险 URL", () => {
  const css = buildFontMapCss({
    微软雅黑: '"PingFang SC", "Microsoft YaHei", sans-serif',
    EmptyGeneric: "sans-serif, serif",
    'Quote"Font': 'Fallback\\"Name',
    KaiTi: {
      url: "https://cdn.example.com/kaiti.woff2",
      format: "woff2",
      local: "KaiTi",
      weight: "400",
    },
    UnsafeFont: {
      url: "javascript:alert(1)",
    },
  });
  assert.equal(
    css,
    [
      '@font-face { font-family: "微软雅黑"; src: local("PingFang SC"), local("Microsoft YaHei"); }',
      '@font-face { font-family: "Quote\\"Font"; src: local("Fallback\\\\\\"Name"); }',
      '@font-face { font-family: "KaiTi"; src: local("KaiTi"), url("https://cdn.example.com/kaiti.woff2") format("woff2"); font-weight: 400; }',
    ].join("\n"),
  );
  assert.equal(buildFontMapCss(undefined), "");
});

test("acquireFontMapStyle 在无文档时安全跳过", { skip: typeof document !== "undefined" }, () => {
  acquireFontMapStyle(buildFontMapCss({ Calibri: "Arial" }))();
});

test("acquireFontMapStyle 按 CSS 共享节点，最后一次释放后移除并允许重新挂载", (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  const styles = new Set<{ textContent: string }>();
  const mockDocument = {
    head: { appendChild: (style: HTMLStyleElement) => styles.add(style) },
    createElement(tag: string) {
      assert.equal(tag, "style");
      return {
        textContent: "",
        setAttribute(name: string, value: string) {
          assert.equal(name, "data-pptx-font-map");
          assert.equal(value, "");
        },
        remove() {
          styles.delete(this);
        },
      };
    },
  };
  Object.defineProperty(globalThis, "document", { value: mockDocument, configurable: true });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  });

  const css = buildFontMapCss({ Calibri: "Arial" });
  const other = buildFontMapCss({ SimSun: "Songti SC" });
  const contents = () => Array.from(styles, (style) => style.textContent);
  const releaseEmpty = acquireFontMapStyle("");
  assert.equal(styles.size, 0);
  releaseEmpty();
  const releaseFirst = acquireFontMapStyle(css);
  const releaseSecond = acquireFontMapStyle(css);
  const releaseOther = acquireFontMapStyle(other);
  assert.deepEqual(contents(), [css, other]);
  releaseFirst();
  releaseFirst();
  assert.deepEqual(contents(), [css, other]);
  releaseSecond();
  assert.deepEqual(contents(), [other]);
  const releaseAgain = acquireFontMapStyle(css);
  assert.deepEqual(contents(), [other, css]);
  releaseOther();
  releaseAgain();
  assert.equal(styles.size, 0);
});

test("detectMissingFonts 在无 DOM 环境安全跳过，无替身时如实报告缺失并支持 WebFont 判定", () => {
  assert.deepEqual(detectMissingFonts(["微软雅黑", "Calibri"]), []);

  const installed = new Set(["PingFang SC", "Arial"]);
  const checker = (family: string) => installed.has(family);

  assert.deepEqual(
    detectMissingFonts(
      ["微软雅黑", "FangSong", "Arial", "sans-serif", "未安装字体", "微软雅黑"],
      undefined,
      checker,
    ),
    ["微软雅黑", "FangSong", "未安装字体"],
  );

  assert.deepEqual(
    detectMissingFonts(
      ["微软雅黑", "KaiTi", "未安装字体"],
      {
        微软雅黑: '"PingFang SC", sans-serif',
        KaiTi: { url: "/fonts/kaiti.woff2", format: "woff2" },
        未安装字体: '"AlsoMissing", sans-serif',
      },
      checker,
    ),
    ["未安装字体"],
  );
});

test("resolveExportFonts 与 htmlToRuns 对齐后端 Windows 字体归一化及中英分流", () => {
  assert.deepEqual(resolveExportFonts('"PingFang SC", sans-serif'), {
    latin: "Segoe UI",
    ea: "Microsoft YaHei",
  });
  assert.deepEqual(resolveExportFonts('Georgia, "Songti SC", serif'), {
    latin: "Georgia",
    ea: "SimSun",
  });
  assert.deepEqual(resolveExportFonts('"SF Pro", Menlo, monospace'), {
    latin: "Segoe UI",
    ea: "Microsoft YaHei",
  });

  const runs = htmlToRuns(
    "<p><span style=\"font-family: Arial, 'PingFang SC', sans-serif\">Hello</span><span style=\"font-family: Arial, 'PingFang SC', sans-serif\">世界</span></p>",
  );
  assert.equal(runs[0]?.options?.fontFace, "Arial");
  assert.equal(runs[1]?.options?.fontFace, "Microsoft YaHei");
});

test("createPptxFontMap 合并默认替身映射与自定义 WebFont 地址", () => {
  const merged = createPptxFontMap({
    Calibri: { local: "Calibri", url: "/fonts/Carlito-Regular.woff2", format: "woff2" },
  });
  assert.ok(Object.hasOwn(merged, "Microsoft YaHei"));
  assert.match(
    buildFontMapCss(merged),
    /@font-face \{ font-family: "Calibri"; src: local\("Calibri"\), url\("\/fonts\/Carlito-Regular\.woff2"\) format\("woff2"\); \}/,
  );
});

test("collectPresentationFonts 合并初始字体与编辑后新增的文本框/表格字体", () => {
  const slides = [
    {
      fill: null,
      layoutElements: [],
      elements: [
        {
          type: "text",
          left: 0,
          top: 0,
          width: 100,
          height: 40,
          rotate: 0,
          content:
            '<p><span style="font-family: &quot;Microsoft YaHei&quot;;"><span style="font-family: KaiTi">楷体正文</span></span></p>',
        },
        {
          type: "table",
          left: 0,
          top: 50,
          width: 100,
          height: 40,
          rotate: 0,
          colWidths: [100],
          rowHeights: [40],
          data: [[{ text: '<p><span style="font-family: FangSong">仿宋单元格</span></p>' }]],
        },
      ],
    },
  ] as unknown as PptxSlideData[];

  assert.deepEqual(collectPresentationFonts([], slides), ["Microsoft YaHei", "KaiTi", "FangSong"]);
});

test("DEFAULT_PPTX_FONT_MAP 覆盖后端 PPT-safe 白名单并生成有效 @font-face", () => {
  for (const font of [
    "Microsoft YaHei",
    "SimHei",
    "SimSun",
    "KaiTi",
    "FangSong",
    "Calibri",
    "Segoe UI",
    "Cambria",
    "Consolas",
    "Impact",
  ]) {
    assert.ok(Object.hasOwn(DEFAULT_PPTX_FONT_MAP, font), `缺少默认替身映射：${font}`);
  }
  const css = buildFontMapCss(DEFAULT_PPTX_FONT_MAP);
  assert.match(
    css,
    /@font-face \{ font-family: "Microsoft YaHei"; src: local\("Microsoft YaHei"\), local\("PingFang SC"\).*font-weight: 400; \}/,
  );
  assert.match(
    css,
    /@font-face \{ font-family: "Microsoft YaHei"; src: local\("Microsoft YaHei Bold"\), local\("PingFang SC Semibold"\).*font-weight: 700; \}/,
  );
  assert.match(
    css,
    /@font-face \{ font-family: "Calibri"; src: local\("Calibri"\), local\("Carlito"\)/,
  );
});
