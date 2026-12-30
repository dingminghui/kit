import type pptxgen from "pptxgenjs";
import { coral, font, heading, ink, teal, text, white } from "./layout.js";

type Cell = pptxgen.TableCell;
type Content = string | Cell;
function table(
  slide: pptxgen.Slide,
  rows: Content[][],
  colW: number[],
  rowH: number[],
  headers: number,
) {
  const styled = rows.map((row, r) =>
    row.map((value): Cell => {
      const cell = typeof value === "string" ? { text: value } : value;
      const header = r < headers;
      const stripe = r % 2 ? "E0EFED" : white;
      return {
        text: cell.text,
        options: {
          bold: header,
          fill: { color: header ? ink : stripe },
          color: header ? white : ink,
          border: { type: "solid", color: header ? "527080" : "BDD8D4", pt: header ? 1.25 : 0.6 },
          ...cell.options,
        },
      };
    }),
  );
  slide.addTable(styled, {
    x: 0.65,
    y: 1.72,
    w: 12,
    colW,
    rowH,
    autoPage: false,
    margin: 0.09,
    fontFace: font,
    fontSize: 14,
    align: "center",
    valign: "middle",
  });
}

function stations(slide: pptxgen.Slide) {
  heading(
    slide,
    "近岸站点的采样进度",
    "六月模拟台账。南湾与北岬各设三个站点，实采量低于计划时需安排补采。",
  );
  const span = (value: string, n: number) => ({ text: value, options: { rowspan: n } });
  const metrics: pptxgen.TextProps[] = [
    { text: "CO", options: { align: "center" } },
    { text: "2", options: { align: "center", subscript: true } },
    { text: "  mg/m", options: { align: "center" } },
    { text: "3", options: { align: "center", superscript: true } },
  ];
  const rows: Content[][] = [
    [
      span("海区", 2),
      span("站点", 2),
      { text: "采样量（瓶）", options: { colspan: 2 } },
      { text: metrics, options: { rowspan: 2 } },
      span("作业安排", 2),
    ],
    ["计划", "实采"],
  ];
  const align = ["top", "middle", "bottom"] as const;
  ["灯塔", "东堤", "礁湖", "浅滩", "入海口", "西港"].forEach((station, i) => {
    const count = [40, 36, 40, 32, 38, 40][i];
    const row: Content[] = [
      station,
      "40",
      { text: String(count), options: { bold: true, color: count < 40 ? coral : teal } },
      String([758, 762, 784, 769, 777, 781][i]),
      {
        text: count === 40 ? "完成归档" : `补采 ${40 - count} 瓶`,
        options: { valign: align[i % 3] },
      },
    ];
    if (i % 3 === 0) row.unshift(span(i === 0 ? "南湾" : "北岬", 3));
    rows.push(row);
  });
  table(
    slide,
    rows,
    [1.3, 1.76, 1.42, 1.42, 2.91, 3.19],
    [0.56, 0.51, 0.62, 0.64, 0.62, 0.64, 0.62, 0.64],
    2,
  );
  text(
    slide,
    "六个站点共计划采样 240 瓶，已采 226 瓶，仍需补采 14 瓶。",
    0.66,
    6.83,
    12,
    0.34,
    14,
    { bold: true, color: teal },
  );
}

function charts(deck: pptxgen) {
  const trends = deck.addSlide();
  heading(
    trends,
    "两座观测站的上半年记录",
    "模拟月报。南湾的采样量每月都高于北岬，六月两站共采样 226 瓶。",
  );
  const months = ["1月", "2月", "3月", "4月", "5月", "6月"];
  function series(name: string, values: number[], labels = months) {
    return { name, labels, values };
  }
  const volume = [
    series("南湾", [64, 75, 86, 90, 104, 116]),
    series("北岬", [51, 63, 69, 83, 93, 110]),
  ];
  function chart(
    slide: pptxgen.Slide,
    index: number,
    title: string,
    type: pptxgen.CHART_NAME,
    data: ReturnType<typeof series>[],
    options: pptxgen.IChartOpts = {},
  ) {
    const x = 0.65 + (index % 2) * 6.15,
      y = 1.61 + Math.floor(index / 2) * 2.82;
    text(slide, title, x, y, 5.83, 0.37, 15, { bold: true });
    slide.addChart(type, structuredClone(data), {
      x,
      y: y + 0.43,
      w: 5.81,
      h: 2.19,
      objectName: title,
      chartColors: [teal, coral, "F3B455", "416485"],
      showLegend: true,
      legendPos: "b",
      legendFontSize: 10,
      catAxisLabelFontSize: 10,
      valAxisLabelFontSize: 10,
      dataLabelFormatCode: "0",
      dataLabelColor: ink,
      ...options,
    });
  }
  const kind = deck.ChartType;
  chart(trends, 0, "各站采样量（瓶）", kind.bar, volume, {
    barDir: "col",
    barGrouping: "clustered",
    showValue: true,
    dataLabelPosition: "outEnd",
    dataLabelFontSize: 10,
    barGapWidthPct: 60,
  });
  chart(trends, 1, "两站合计采样量（瓶）", kind.bar, volume, {
    barDir: "col",
    barGrouping: "stacked",
    barOverlapPct: 100,
  });
  chart(
    trends,
    2,
    "月均水温（°C）",
    kind.line,
    [series("南湾", [9, 10, 13, 16, 20, 23]), series("北岬", [7, 8, 10, 15, 17, 21])],
    { lineDataSymbol: "circle", lineDataSymbolSize: 6 },
  );
  chart(
    trends,
    3,
    "两站累计采样量（瓶）",
    kind.area,
    [series("累计", [115, 253, 408, 581, 778, 1004])],
    { showLegend: false },
  );
  const mix = deck.addSlide();
  heading(
    mix,
    "六月采样分布与现场条件",
    "模拟数据。上排按海区与采样方式拆分 226 瓶样本，下排比较六个站点。",
  );
  chart(mix, 0, "各海区采样占比", kind.pie, [series("采样量", [116, 110], ["南湾", "北岬"])], {
    showPercent: true,
    dataLabelPosition: "bestFit",
    dataLabelFormatCode: "0%",
  });
  chart(
    mix,
    1,
    "采样方式（瓶）",
    kind.doughnut,
    [series("采样量", [96, 78, 52], ["岸边", "船测", "浮标"])],
    { holeSize: 50, showValue: true, dataLabelPosition: "ctr", dataLabelColor: white },
  );
  chart(
    mix,
    2,
    "各站点实采量（瓶）",
    kind.bar,
    [
      series(
        "实采量",
        [40, 36, 40, 32, 38, 40],
        ["灯塔", "东堤", "礁湖", "浅滩", "入海口", "西港"],
      ),
    ],
    { barDir: "bar", showLegend: false },
  );
  chart(
    mix,
    3,
    "风速（米/秒）与浪高（米）",
    kind.scatter,
    [series("风速", [2, 3, 4, 5, 6, 7]), series("浪高", [0.3, 0.6, 0.5, 0.9, 1.1, 1.5])],
    { showLegend: false, lineSize: 0, lineDataSymbol: "circle", lineDataSymbolSize: 8 },
  );
}

export function dataSlides(deck: pptxgen) {
  stations(deck.addSlide());
  charts(deck);
}

export function report(slide: pptxgen.Slide) {
  heading(
    slide,
    "全量导出的五项核对记录",
    "切页效果和自动换片各产生一条提示。导出后，应能在报告中找到以下六个代码。",
  );
  table(
    slide,
    [
      ["源文件特性", "全量导出后的变化", "报告代码"],
      ["淡入与自动换片", "移除淡入效果和 5 秒换片计时", "transition-dropped\nnarration-dropped"],
      ["元素动画", "标题直接显示，移除入场动画", "animation-dropped"],
      ["SmartArt", "图示拆成独立图形", "smartart-flattened"],
      ["ChartEx", "移除扩展图表", "chartex-dropped"],
      ["版式装饰条", "将页脚色条写入页面底层", "layout-flattened"],
    ],
    [3.1, 5.22, 3.68],
    [0.61, 0.88, 0.69, 0.69, 0.69, 0.69],
    1,
  );
  text(slide, "图示回退", 0.65, 6.25, 1.65, 0.43, 15, { bold: true });
  text(slide, "ChartEx 仅在兼容软件中显示", 7.18, 6.88, 5.45, 0.43, 15, { bold: true });
}
