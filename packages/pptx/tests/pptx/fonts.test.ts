import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildFontMapCss,
  detectMissingFonts,
  parseFontFamilyList,
  resolveFontFamily,
} from "../../src/utils/fonts.js";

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

test("buildFontMapCss 生成 local() @font-face 并过滤通用字体族与特殊字符转义", () => {
  const css = buildFontMapCss({
    微软雅黑: '"PingFang SC", "Microsoft YaHei", sans-serif',
    EmptyGeneric: "sans-serif, serif",
    'Quote"Font': 'Fallback\\"Name',
  });
  assert.equal(
    css,
    [
      '@font-face { font-family: "微软雅黑"; src: local("PingFang SC"), local("Microsoft YaHei"); }',
      '@font-face { font-family: "Quote\\"Font"; src: local("Fallback\\\\\\"Name"); }',
    ].join("\n"),
  );
  assert.equal(buildFontMapCss(undefined), "");
});

test("detectMissingFonts 在无 DOM 环境安全跳过，并支持 fontMap 兜底判定", () => {
  assert.deepEqual(detectMissingFonts(["微软雅黑", "Calibri"]), []);

  const installed = new Set(["PingFang SC", "Arial"]);
  const checker = (family: string) => installed.has(family);

  assert.deepEqual(
    detectMissingFonts(
      ["微软雅黑", "Arial", "sans-serif", "未安装字体", "微软雅黑"],
      undefined,
      checker,
    ),
    ["微软雅黑", "未安装字体"],
  );

  assert.deepEqual(
    detectMissingFonts(
      ["微软雅黑", "未安装字体"],
      {
        微软雅黑: '"PingFang SC", sans-serif',
        未安装字体: '"AlsoMissing", sans-serif',
      },
      checker,
    ),
    ["未安装字体"],
  );
});
