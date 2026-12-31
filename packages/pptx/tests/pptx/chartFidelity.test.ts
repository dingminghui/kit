import { DOMParser } from "@xmldom/xmldom";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import type { PptxPresentation } from "../../src/types.js";
import type { ChartElement } from "../../src/utils/chartEdit.js";
import { createChart, getChartData } from "../../src/utils/chartEdit.js";
import { applyChartOoxml, CHART_NS } from "../../src/utils/chartOoxml.js";
import { buildChartOption } from "../../src/utils/chartOption.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { blankSlide } from "../../src/utils/insert.js";
import { AssetRegistry, normalizePresentation } from "../../src/utils/normalize.js";
import { attachPreservedNativeOoxml } from "../../src/utils/ooxmlPreserve.js";
import { parsePptx, releasePptxResources } from "../../src/utils/parse.js";

const file = new URL(
  "../../../storybook/public/samples/pptx/kit-pptx-feature-showcase.pptx",
  import.meta.url,
);
const size = { width: 960, height: 540 };

function chartOption(chart: ChartElement, showLegend: boolean) {
  assert.equal(chart.showLegend, showLegend);
  const option = buildChartOption(chart, []);
  assert.ok(option?.legend && !Array.isArray(option.legend));
  assert.equal(option.legend.show, showLegend);
  if (showLegend) {
    assert.equal(chart.legendPos, "b");
    assert.equal(option.legend.bottom, 2);
  }
  assert.ok(Array.isArray(option.series));
  assert.equal(option.series.length, 1);
  return { option, series: option.series[0] };
}

function checkCharts(doc: PptxPresentation) {
  const charts = doc.slides[7].elements.filter((item) => item.type === "chart");
  assert.equal(charts.length, 4);
  const [pie, ring, bar, scatter] = charts;

  assert.equal(pie.chartType, "pieChart");
  assert.equal(pie.showPercent, true);
  assert.equal(pie.showDataLabels, false);
  assert.equal(pie.dataLabelPosition, "bestFit");
  assert.deepEqual(getChartData(pie)?.categories, ["南湾", "北岬"]);
  const slices = chartOption(pie, true).series;
  assert.equal(slices.type, "pie");
  assert.equal(slices.label?.show, true);
  assert.equal(slices.label?.position, "inside");
  assert.equal(slices.label?.formatter, "{d}%");
  assert.deepEqual(
    slices.data?.map(
      (point) => point && typeof point === "object" && "name" in point && point.name,
    ),
    ["南湾", "北岬"],
  );

  assert.equal(ring.chartType, "doughnutChart");
  assert.equal(ring.showDataLabels, true);
  assert.equal(ring.showPercent, false);
  assert.equal(ring.dataLabelColor, "#FFFFFF");
  assert.deepEqual(getChartData(ring)?.categories, ["岸边", "船测", "浮标"]);
  const sectors = chartOption(ring, true).series;
  assert.equal(sectors.type, "pie");
  assert.equal(sectors.label?.show, true);
  assert.equal(sectors.label?.formatter, "{c}");
  assert.equal(sectors.label?.position, "inside");
  assert.equal(sectors.label?.color, "#FFFFFF");

  const stations = ["灯塔", "东堤", "礁湖", "浅滩", "入海口", "西港"];
  assert.equal(bar.chartType, "barChart");
  assert.equal(bar.barDir, "bar");
  assert.deepEqual(getChartData(bar)?.categories, stations);
  const bars = chartOption(bar, false);
  assert.equal(bars.series.type, "bar");
  const axis = bars.option.yAxis;
  assert.ok(axis && !Array.isArray(axis) && axis.type === "category");
  assert.deepEqual(axis.data, stations);

  assert.equal(scatter.chartType, "scatterChart");
  assert.equal(scatter.style, "marker");
  const scatterPlot = chartOption(scatter, false);
  const points = scatterPlot.series;
  assert.equal(points.type, "scatter");
  assert.equal(points.symbol, "circle");
  assert.ok(scatterPlot.option.xAxis && !Array.isArray(scatterPlot.option.xAxis));
  assert.deepEqual(scatterPlot.option.xAxis.boundaryGap, [0, "10%"]);
  assert.ok(Array.isArray(scatterPlot.option.yAxis) && scatterPlot.option.yAxis[0]);
  assert.deepEqual(scatterPlot.option.yAxis[0].boundaryGap, [0, "10%"]);
  assert.deepEqual(points.data, [
    [2, 0.3],
    [3, 0.6],
    [4, 0.5],
    [5, 0.9],
    [6, 1.1],
    [7, 1.5],
  ]);
  return charts.map(getChartData);
}

test("展示样例第 8 页四张图表的类目、图例、标签和散点样式在解析、渲染和导出后保持一致", async (t) => {
  const doc = await parsePptx(new Uint8Array(await readFile(file)).buffer);
  const assets = new AssetRegistry(doc);
  t.after(() => assets.dispose());
  const original = checkCharts(doc);
  const result = await exportPptx(normalizePresentation(doc), assets);
  const output = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(output));
  assert.deepEqual(checkCharts(output), original);
});

test("嵌套图表先按形状 ID 匹配，缺失 ID 时按剩余顺序回填", async () => {
  const slides = Array.from({ length: 8 }, blankSlide);
  const pie = { ...createChart(size, "pieChart"), id: "5" };
  const ring = { ...createChart(size, "doughnutChart"), id: "" };
  slides[7].elements.push({
    type: "group",
    id: "group",
    ...size,
    order: 0,
    left: 0,
    top: 0,
    rotate: 0,
    isFlipH: false,
    isFlipV: false,
    elements: [ring, pie],
  });
  await attachPreservedNativeOoxml(new Uint8Array(await readFile(file)).buffer, slides);
  assert.equal(pie.showPercent, true);
  assert.equal(ring.showPercent, false);
  assert.equal(ring.dataLabelColor, "#FFFFFF");
});

test("隐藏图例后饼图居中，坐标图收回底部空间", () => {
  const pie = createChart(size, "pieChart");
  const option = buildChartOption({ ...pie, showLegend: false }, []);
  assert.ok(Array.isArray(option?.series));
  const slices = option.series[0];
  assert.equal(slices.type, "pie");
  assert.deepEqual(slices.center, ["50%", "50%"]);
  const bar = createChart(size, "barChart");
  const visible = buildChartOption(bar, [])?.grid;
  const hidden = buildChartOption({ ...bar, showLegend: false }, [])?.grid;
  assert.ok(visible && hidden && !Array.isArray(visible) && !Array.isArray(hidden));
  assert.ok(Number(hidden.bottom) < Number(visible.bottom));
});

function chartXml(plot: string) {
  const xml = `<c:chartSpace xmlns:c="${CHART_NS}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
    <c:chart><c:plotArea>${plot}</c:plotArea><c:legend><c:legendPos val="l"/></c:legend></c:chart>
  </c:chartSpace>`;
  return new DOMParser().parseFromString(xml, "application/xml").documentElement!;
}

test("组合图按子图补齐多层类目，保留已有标签并读取图级数据标签", () => {
  const group = { colors: [], axisIds: ["1"], seriesIndices: [0] };
  const values = [
    { x: "0", y: 1 },
    { x: "1", y: 2 },
  ];
  const bar = { key: "数量", values, xlabels: { "0": "原有" } };
  const line = { key: "趋势", values, xlabels: {} };
  const chart: ChartElement = {
    ...createChart(size, "barChart"),
    chartType: "comboChart",
    groups: [
      { ...group, chartType: "barChart", data: [bar] },
      { ...group, chartType: "lineChart", seriesIndices: [1], data: [line] },
    ],
  };
  const series = `<c:ser><c:cat><c:multiLvlStrRef><c:multiLvlStrCache>
    <c:lvl><c:pt idx="1"><c:v>西港</c:v></c:pt><c:pt idx="0"><c:v>东堤</c:v></c:pt></c:lvl>
    <c:lvl><c:pt idx="1"><c:v>二月</c:v></c:pt></c:lvl>
  </c:multiLvlStrCache></c:multiLvlStrRef></c:cat></c:ser>`;
  applyChartOoxml(
    chart,
    chartXml(`<c:barChart>${series}<c:dLbls><c:showVal val="1"/>
    <c:txPr><a:solidFill><a:srgbClr val="123ABC"/></a:solidFill></c:txPr></c:dLbls>
    </c:barChart><c:lineChart>${series}</c:lineChart>`),
  );
  assert.deepEqual(bar.xlabels, { 0: "原有", 1: "西港 二月" });
  assert.deepEqual(line.xlabels, { 0: "东堤", 1: "西港 二月" });
  assert.equal(chart.legendPos, "l");
  const option = buildChartOption(chart, []);
  assert.ok(option?.legend && !Array.isArray(option.legend));
  assert.equal(option.legend.left, 2);
  assert.equal(option.legend.orient, "vertical");
  assert.ok(Array.isArray(option.series));
  for (const item of option.series) {
    assert.equal(item.label?.show, true);
    assert.equal(item.label?.color, "#123ABC");
  }
});

test("仅当所有散点系列都显式隐藏连线时修正为纯散点", () => {
  const chart = createChart(size, "scatterChart");
  assert.equal(chart.chartType, "scatterChart");
  chart.style = "lineMarker";
  const plot = (width: number) =>
    chartXml(`<c:scatterChart>
    <c:ser><c:spPr><a:ln><a:noFill/></a:ln></c:spPr></c:ser>
    <c:ser><c:spPr><a:ln w="${width}"/></c:spPr></c:ser>
  </c:scatterChart>`);
  applyChartOoxml(chart, plot(12700));
  assert.equal(chart.style, "lineMarker");
  applyChartOoxml(chart, plot(0));
  assert.equal(chart.style, "marker");
});
