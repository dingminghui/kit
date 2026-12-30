import type pptxgen from "pptxgenjs";
import { coast, formulaPreview, waveform } from "./assets.js";
import { block, heading, ink, shadow, teal, text, white } from "./layout.js";

function layers(slide: pptxgen.Slide) {
  heading(
    slide,
    "观测站的组合与图层",
    "按住 Ctrl 或 ⌘ 双击左侧站名。右侧卡片可以取消组合，调整层次后再重新组合。",
  );
  slide.addImage({ data: coast, objectName: "站景", x: 0.65, y: 1.86, w: 5.72, h: 3.58 });
  block(slide, "题签", 0.65, 5.44, 5.72, 1.2, ink);
  text(slide, "潮汐观测站", 0.94, 5.62, 4, 0.75, 30, {
    bold: true,
    color: white,
    objectName: "站名",
  });
  text(slide, "S 04", 5, 5.74, 1, 0.5, 17, {
    bold: true,
    color: "9EEAD9",
    objectName: "站号",
    align: "right",
  });
  ["清晨  06:00", "正午  12:00", "傍晚  18:00"].forEach((title, i) => {
    const x = 7.08 + i * 0.65,
      y = 2 + i * 0.84;
    const color = [teal, "296290", ink][i];
    block(
      slide,
      "卡片" + i,
      x,
      y,
      4.05,
      2.62,
      color,
      { fill: { color, transparency: 12 }, shadow: { ...shadow } },
      "roundRect",
    );
    text(slide, title, x + 0.27, y + 0.15, 3.5, 0.5, 17, {
      bold: true,
      color: white,
      objectName: "时间" + i,
    });
  });
  text(slide, "3.6 m", 8.67, 4.58, 3.2, 0.92, 44, {
    bold: true,
    color: "9EEAD9",
    objectName: "潮位",
  });
  text(slide, "南湾站实测水位", 8.7, 5.65, 3, 0.43, 16, { color: white, objectName: "潮位标签" });
}

const control = '<m:ctrlPr><a:rPr sz="2200"/></m:ctrlPr>';
const run = (value: string) => `<m:r><a:rPr sz="2200"/><m:t>${value}</m:t></m:r>`;
const square = (value: string) =>
  `<m:sSup><m:sSupPr>${control}</m:sSupPr><m:e>${run(value)}</m:e><m:sup>${run("2")}</m:sup></m:sSup>`;
const root = (value: string) =>
  `<m:rad><m:radPr><m:degHide m:val="1"/>${control}</m:radPr><m:deg/><m:e>${value}</m:e></m:rad>`;
const fraction = (a: string, b: string) =>
  `<m:f><m:fPr>${control}</m:fPr><m:num>${a}</m:num><m:den>${b}</m:den></m:f>`;

export const formulas = [
  {
    title: "二次方程的根",
    description: "图片回退，比较根号与分式",
    fallback: "x = (−b ± √(b² − 4ac)) / (2a)",
    xml: run("x=") + fraction(run("−b±") + root(square("b") + run("−4ac")), run("2a")),
  },
  {
    title: "高斯积分",
    description: "文本回退，检查积分上下限",
    fallback: "∫₋∞⁺∞ exp(−x²) dx = √π",
    xml: `<m:nary><m:naryPr><m:chr m:val="∫"/>${control}</m:naryPr><m:sub>${run("−∞")}</m:sub><m:sup>${run("∞")}</m:sup><m:e>${run("exp(−") + square("x") + run(") dx")}</m:e></m:nary>${run("=") + root(run("π"))}`,
  },
  {
    title: "前 n 个正整数之和",
    description: "文本回退，检查求和符号与分母",
    fallback: "Σ (k = 1…n) k = n(n+1)/2",
    xml: `<m:nary><m:naryPr><m:chr m:val="∑"/>${control}</m:naryPr><m:sub>${run("k=1")}</m:sub><m:sup>${run("n")}</m:sup><m:e>${run("k")}</m:e></m:nary>${run("=") + fraction(run("n(n+1)"), run("2"))}`,
  },
];

function equations(slide: pptxgen.Slide) {
  heading(
    slide,
    "原生数学公式与回退显示",
    "移动任一公式后导出，再用 PowerPoint 打开，检查原生公式的结构和位置。",
  );
  formulas.forEach(({ title, description, fallback }, i) => {
    const y = 1.8 + i * 1.77;
    text(slide, title, 0.68, y + 0.12, 4.6, 0.54, 21, { bold: true });
    text(slide, description, 0.68, y + 0.77, 4.65, 0.39, 14, { color: teal });
    text(slide, fallback, 5.48, y, 7.1, 1.42, 21, { align: "center", objectName: "公式" + i });
  });
  slide.addImage({
    data: formulaPreview,
    x: 5.48,
    y: 1.8,
    w: 7.1,
    h: 1.42,
    objectName: "公式预览",
  });
}

function audio(slide: pptxgen.Slide) {
  heading(
    slide,
    "水听器校准音",
    "点击播放，听取持续两秒的 440 Hz 正弦波。导出后再播放一次，比较时长与音高。",
  );
  slide.addImage({ data: waveform, objectName: "校准音", x: 0.65, y: 1.85, w: 12, h: 3 });
  ["440 Hz", "44.1 kHz", "16 bit", "2.00 s"].forEach((value, i) => {
    text(slide, value, 0.7 + 3.07 * i, 5.29, 2.7, 0.67, 30, { bold: true });
    text(
      slide,
      ["信号频率", "采样率", "单声道 PCM", "音频长度"][i],
      0.7 + 3.07 * i,
      6.14,
      2.7,
      0.46,
      17,
      { color: teal },
    );
  });
}

export function advancedSlides(deck: pptxgen) {
  layers(deck.addSlide());
  equations(deck.addSlide());
  audio(deck.addSlide());
}
