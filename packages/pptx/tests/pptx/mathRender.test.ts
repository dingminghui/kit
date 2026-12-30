import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PptxMathElement } from "../../src/components/slide/PptxMathElement.js";
import {
  extractMathStyle,
  loadKatex,
  normalizeMathLatex,
  renderMathToHtml,
} from "../../src/utils/math.js";
import { parsePptx, releasePptxResources } from "../../src/utils/parse.js";
import { findMatches, highlightMatches } from "../../src/utils/search.js";

test("数学符号和希腊字母转为命令，仅在紧跟字母时补空格", () => {
  assert.equal(
    normalizeMathLatex("−αx±β∓πr×2÷γ·Δ"),
    "-\\alpha x\\pm\\beta\\mp\\pi r\\times2\\div\\gamma\\cdot\\Delta",
  );
  assert.equal(normalizeMathLatex("∫∬∭∮∑∏∞"), "\\int\\iint\\iiint\\oint\\sum\\prod\\infty");
  assert.equal(
    normalizeMathLatex("≤≥≠≈≡→←↔⇒⇔"),
    "\\le\\ge\\ne\\approx\\equiv\\to\\leftarrow\\leftrightarrow\\Rightarrow\\Leftrightarrow",
  );
  assert.equal(
    normalizeMathLatex("∂x∇f∈A∉B⊂C⊆D∪E∩F∀n∃m"),
    "\\partial x\\nabla f\\in A\\notin B\\subset C\\subseteq D\\cup E\\cap F\\forall n\\exists m",
  );
  assert.equal(normalizeMathLatex("\\frac{\\pi}{2}\\text{单位}"), "\\frac{\\pi}{2}\\text{单位}");
});

test("原生字号按百分之一磅换算，只读取文字的实色填充", () => {
  const xml =
    '<a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:pPr algn="l"/><a:rPr lang="zh-CN" sz="2100"><a:solidFill><a:srgbClr val="2A5bc0"/></a:solidFill></a:rPr>';
  assert.deepEqual(extractMathStyle(xml), { fontSize: 21, color: "#2A5bc0", textAlign: "left" });
  assert.deepEqual(extractMathStyle("<a:pPr algn='r'/><a:rPr sz='1250'/>"), {
    fontSize: 12.5,
    textAlign: "right",
  });
  assert.deepEqual(extractMathStyle(), { textAlign: "center" });
  assert.deepEqual(
    extractMathStyle('<a:rPr sz="0"><a:solidFill><a:srgbClr val="bad"/></a:solidFill></a:rPr>'),
    { textAlign: "center" },
  );
});

test("Node 复用同一个加载任务，非法 LaTeX 返回 null", async () => {
  const pending = loadKatex();
  assert.equal(loadKatex(), pending);
  const katex = await pending;
  assert.equal(renderMathToHtml(katex, "\\frac{1}{"), null);
  assert.equal(renderMathToHtml(katex, "\\invalidCommand{x}"), null);
});

test("搜索按原始公式定位多次命中，清除高亮后保留原文", () => {
  const text = "x=\\frac{x}{2}";
  const formula = { dataset: { pptxText: text } };
  const slide = { dataset: { pptxSlide: "1" }, querySelectorAll: () => [formula] };
  const root = { querySelectorAll: () => [slide] } as unknown as HTMLElement;
  const result = highlightMatches(root, [text], findMatches([text], "x"));
  assert.deepEqual(result.marks, [[formula], [formula]]);
  assert.deepEqual(formula.dataset, { pptxText: text, pptxSearch: "" });
  result.clear();
  assert.deepEqual(formula.dataset, { pptxText: text });
});

test("综合样例第 10 页的三个原生公式均可排版，加载前保留图片或原文", async () => {
  const sample = new URL(
    "../../../storybook/public/samples/pptx/kit-pptx-feature-showcase.pptx",
    import.meta.url,
  );
  const doc = await parsePptx(new Uint8Array(await readFile(sample)).buffer);
  try {
    const formulas = doc.slides[9].elements.filter((element) => element.type === "math");
    assert.deepEqual(
      formulas.map(({ latex }) => normalizeMathLatex(latex)),
      [
        "x=\\frac{-b\\pm\\sqrt{b^{2}-4ac}}{2a}",
        "\\int_{-\\infty}^{\\infty}{exp(-x^{2}) dx}=\\sqrt{\\pi}",
        "\\sum_{k=1}^{n}{k}=\\frac{n(n+1)}{2}",
      ],
    );
    const katex = await loadKatex();
    for (const [index, element] of formulas.entries()) {
      assert.deepEqual(extractMathStyle(element.rawOoxml), { fontSize: 22, textAlign: "center" });
      const preview = renderToStaticMarkup(createElement(PptxMathElement, { element }));
      assert.ok(preview.includes('data-pptx-text="' + (element.text || element.latex) + '"'));
      assert.match(preview, /font-size:22px/);
      if (index === 0) assert.match(preview, /<img /);
      else assert.ok(element.text && preview.includes(">" + element.text + "<"));

      const html = renderMathToHtml(katex, element.latex);
      assert.ok(html);
      assert.match(html, /class="katex-display"/);
      assert.match(html, /class="katex-html"/);
      assert.doesNotMatch(html, /<math\b|katex-error/);
      assert.ok(html.includes(["mfrac", "∫", "∑"][index]));
    }
  } finally {
    releasePptxResources(doc);
  }
});
