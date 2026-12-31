import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { test } from "node:test";
import type { ChartElement } from "../../src/utils/chartEdit.js";
import {
  createChart,
  getChartData,
  transposeChartData,
  updateChartElement,
} from "../../src/utils/chartEdit.js";
import { formatChartNumber } from "../../src/utils/chartLabels.js";
import { applyChartOoxml, CHART_NS } from "../../src/utils/chartOoxml.js";
import { buildChartOption } from "../../src/utils/chartOption.js";
import { parseXml } from "../../src/utils/export/ooxml.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { blankSlide } from "../../src/utils/insert.js";
import { normalizePresentation } from "../../src/utils/normalize.js";
import { parsePptx, releasePptxResources } from "../../src/utils/parse.js";

const size = { width: 960, height: 540 };

async function roundTrip(t: TestContext, elements: ChartElement[]) {
  const result = await exportPptx(
    normalizePresentation({
      size,
      slides: [{ ...blankSlide(), elements }],
      themeColors: [],
      usedFonts: [],
      slideTexts: [""],
    }),
  );
  assert.deepEqual(result.warnings, []);
  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  const charts = parsed.slides[0].elements.filter((el) => el.type === "chart");
  assert.equal(charts.length, elements.length);
  return charts;
}

function xml(content: string) {
  return parseXml(
    `<c:chartSpace xmlns:c="${CHART_NS}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><c:chart>${content}</c:chart></c:chartSpace>`,
  );
}

function seriesOf(chart: ChartElement) {
  const series = buildChartOption(chart, [])?.series;
  assert.ok(Array.isArray(series));
  return series;
}

test("气泡编辑同步三列，增删行列和转置都保留独立横坐标与大小", () => {
  const original = updateChartElement(createChart(size, "bubbleChart"), {
    categories: ["北京", "上海"],
    series: [
      { name: "甲", values: [3, 4], xValues: [1, 2], sizes: [0, -1] },
      { name: "乙", values: [5, 6], xValues: [7, 8], sizes: [9, 10] },
    ],
  });
  const before = getChartData(original)!;
  const transposed = transposeChartData(before);
  assert.deepEqual(transposed.categories, ["甲", "乙"]);
  assert.deepEqual(transposed.series[0], {
    name: "北京",
    values: [3, 5],
    xValues: [1, 7],
    sizes: [0, 9],
  });
  assert.deepEqual(transposeChartData(transposed), before);
  let chart = updateChartElement(original, { edit: { type: "addRow" } });
  chart = updateChartElement(chart, { edit: { type: "addSeries" } });
  for (const [axis, value] of [
    ["x", 11],
    ["y", 12],
    ["size", -13],
  ] as const)
    chart = updateChartElement(chart, { edit: { type: "cell", row: 2, col: 2, axis, value } });
  chart = updateChartElement(chart, { edit: { type: "deleteRow", index: 0 } });
  chart = updateChartElement(chart, { edit: { type: "deleteSeries", index: 0 } });
  assert.deepEqual(getChartData(chart)?.series[1], {
    name: "系列 3",
    values: [0, 12],
    xValues: [2, 11],
    sizes: [1, -13],
  });
  const bar = updateChartElement(chart, { chartType: "barChart" });
  assert.deepEqual(
    getChartData(updateChartElement(bar, { chartType: "bubbleChart" })),
    getChartData(chart),
  );
  assert.deepEqual(getChartData(original), before);
});

test("气泡直径按宽度或面积缩放，隐藏负值时排除其对比例尺的影响", async (t) => {
  const chart = updateChartElement(createChart(size, "bubbleChart"), {
    categories: ["甲", "乙", "丙"],
    series: [{ name: "销量", values: [4, 5, 6], sizes: [25, 100, -200] }],
    bubbleScale: 120,
    sizeRepresents: "w",
    showNegBubbles: false,
    axisTitleX: "横坐标",
    axisTitleY: "销量",
    axisMinY: 0,
    axisMaxY: 10,
  });
  const [parsed] = await roundTrip(t, [chart]);
  assert.equal(parsed.axisTitleX, "横坐标");
  assert.equal(parsed.axisTitleY, "销量");
  assert.equal(parsed.axisMinY, 0);
  assert.equal(parsed.axisMaxY, 10);
  const width = seriesOf(parsed)[0];
  const area = seriesOf(updateChartElement(parsed, { sizeRepresents: "area" }))[0];
  assert.ok(width.type === "scatter" && area.type === "scatter");
  assert.deepEqual(width.data, [
    [1, 4, 25],
    [2, 5, 100],
  ]);
  assert.ok(typeof width.symbolSize === "function" && typeof area.symbolSize === "function");
  const max = Reflect.apply(width.symbolSize, undefined, [[2, 5, 100]]);
  assert.equal(Reflect.apply(width.symbolSize, undefined, [[1, 4, 25]]), max / 4);
  assert.equal(Reflect.apply(area.symbolSize, undefined, [[1, 4, 25]]), max / 2);
  const negative = seriesOf(updateChartElement(parsed, { showNegBubbles: true }))[0].data?.[2];
  assert.ok(negative && typeof negative === "object" && "itemStyle" in negative);
  assert.equal(negative.itemStyle?.color, "transparent");
  assert.ok(negative.itemStyle?.borderColor);
});

test("富文本标题、缓存轴标题、平滑曲线、标签和数字格式解析渲染后可再次读回", async (t) => {
  const chart = createChart(size, "lineChart");
  applyChartOoxml(
    chart,
    xml(`<c:title><c:tx><c:rich><a:p><a:r><a:t>季度</a:t></a:r><a:r><a:t>趋势</a:t></a:r></a:p></c:rich></c:tx></c:title>
    <c:plotArea><c:lineChart><c:ser><c:smooth val="1"/></c:ser><c:dLbls>
      <c:numFmt formatCode="¥#,##0.00"/><c:showVal val="1"/><c:showCatName val="1"/><c:showSerName val="1"/><c:dLblPos val="b"/>
    </c:dLbls></c:lineChart>
    <c:catAx><c:title><c:tx><c:strRef><c:strCache><c:pt idx="0"><c:v>季度</c:v></c:pt></c:strCache></c:strRef></c:tx></c:title></c:catAx>
    <c:valAx><c:title><c:tx><c:rich><a:p><a:r><a:t>变化率</a:t></a:r></a:p></c:rich></c:tx></c:title>
      <c:scaling><c:min val="-1"/><c:max val="50"/></c:scaling><c:numFmt formatCode="0.0%"/></c:valAx>
    </c:plotArea>`),
  );
  function check(item: ChartElement) {
    const option = buildChartOption(item, [], "测试字体");
    assert.deepEqual(option?.textStyle, { fontFamily: "测试字体" });
    assert.ok(option?.title && !Array.isArray(option.title));
    assert.equal(option.title.text, "季度趋势");
    assert.ok(option.xAxis && !Array.isArray(option.xAxis));
    assert.equal(option.xAxis.name, "季度");
    assert.ok(Array.isArray(option.yAxis));
    const axis = option.yAxis[0];
    assert.equal(axis.name, "变化率");
    assert.equal(axis.min, -1);
    assert.equal(axis.max, 50);
    assert.equal(axis.splitLine?.show, false);
    const format = axis.axisLabel?.formatter;
    assert.ok(typeof format === "function");
    assert.equal(Reflect.apply(format, undefined, [0.123]), "12.3%");
    const line = seriesOf(item)[0];
    assert.ok(line.type === "line");
    assert.equal(line.smooth, true);
    assert.equal(line.label?.position, "bottom");
    const label = line.label?.formatter;
    assert.ok(typeof label === "function");
    assert.equal(
      Reflect.apply(label, undefined, [{ name: "春", seriesName: "销量", value: 1234.56 }]),
      "销量、春: ¥1,234.56",
    );
  }
  check(chart);
  check((await roundTrip(t, [chart]))[0]);
});

test("没有标题和轴节点的旧图表不补写默认值", () => {
  const chart = createChart(size, "lineChart");
  applyChartOoxml(
    chart,
    xml(
      '<c:autoTitleDeleted val="1"/><c:title/><c:plotArea><c:lineChart><c:ser/></c:lineChart></c:plotArea>',
    ),
  );
  for (const key of [
    "title",
    "smooth",
    "showGridlines",
    "axisMinY",
    "showCatName",
    "dataLabelFormatCode",
  ])
    assert.equal(key in chart, false);
  assert.equal(formatChartNumber(0.125, "0%"), "13%");
  assert.equal(formatChartNumber(10000, "#,##0"), "10,000");
  assert.equal(formatChartNumber(-1, "0.0"), "-1.0");
  assert.equal(formatChartNumber(1.2, "0.00"), "1.20");
});

test("组合图交换主次轴后不改变图组顺序，次轴不重复绘制网格线", async (t) => {
  const group = {
    colors: ["#ffffff"],
    data: [{ key: "甲", values: [{ x: "0", y: 10 }], xlabels: { "0": "春" } }],
    axisIds: ["10", "20"],
  };
  const chart: ChartElement = {
    ...createChart(size, "barChart"),
    chartType: "comboChart",
    groups: [
      { ...group, chartType: "barChart", seriesIndices: [0] },
      { ...group, chartType: "lineChart", seriesIndices: [1] },
    ],
  };
  const styled = updateChartElement(chart, {
    groupAxes: ["secondary", "primary"],
    colors: ["#112233", "#445566"],
    title: "趋势",
    showLegend: true,
    legendPos: "t",
    showDataLabels: true,
    showCatName: true,
    showPercent: true,
    dataLabelColor: "#ABCDEF",
    dataLabelPosition: "ctr",
    showGridlines: true,
    axisTitleY: "主轴",
    axisMinY: 0,
    axisMaxY: 20,
    axisNumFmtY: "0.0",
    secondaryAxisTitleY: "次轴",
    secondaryAxisMinY: -50,
    secondaryAxisMaxY: 100,
    secondaryAxisNumFmtY: "0.00",
    smooth: true,
    gapWidth: 80,
    overlap: 25,
  });
  assert.deepEqual(
    chart.groups.map((g) => g.axisIds),
    [
      ["10", "20"],
      ["10", "20"],
    ],
  );
  const [parsed] = await roundTrip(t, [styled]);
  for (const item of [styled, parsed]) {
    assert.equal(item.title, "趋势");
    assert.equal(item.legendPos, "t");
    assert.equal(item.showCatName, true);
    assert.equal(item.showPercent, true);
    assert.equal(item.dataLabelColor, "#ABCDEF");
    assert.equal(item.secondaryAxisNumFmtY, "0.00");
    const opt = buildChartOption(item, []);
    assert.ok(Array.isArray(opt?.yAxis));
    assert.deepEqual(
      opt.yAxis.map((a) => [a.name, a.min, a.max, a.splitLine?.show]),
      [
        ["主轴", 0, 20, true],
        ["次轴", -50, 100, false],
      ],
    );
    const [bar, line] = seriesOf(item);
    assert.ok(bar.type === "bar" && line.type === "line");
    assert.equal(bar.yAxisIndex, 1);
    assert.equal(line.yAxisIndex, 0);
    assert.equal(line.smooth, true);
    assert.equal(bar.label?.position, "inside");
    assert.equal(bar.barGap, "-25%");
    assert.ok(bar.barCategoryGap);
    assert.equal(bar.itemStyle?.color, "#112233");
    assert.equal(line.itemStyle?.color, "#445566");
  }
  const single = updateChartElement(parsed, { groupAxes: [0, 0] });
  assert.deepEqual(
    seriesOf(single).map((s) => "yAxisIndex" in s && s.yAxisIndex),
    [0, 0],
  );
});

test("散点图五种连线和标记组合往返一致", async (t) => {
  const styles = ["marker", "lineMarker", "smoothMarker", "line", "smooth"] as const;
  const charts = await roundTrip(
    t,
    styles.map((scatterStyle) =>
      updateChartElement(createChart(size, "scatterChart"), { scatterStyle }),
    ),
  );
  for (const [i, chart] of charts.entries()) {
    assert.ok(chart.chartType === "scatterChart");
    assert.equal(chart.style, styles[i]);
    const first = seriesOf(chart)[0];
    if (chart.style === "marker") assert.equal(first.type, "scatter");
    else {
      assert.ok(first.type === "line");
      assert.equal(first.smooth, styles[i].startsWith("smooth"));
      assert.equal(first.showSymbol, styles[i].endsWith("Marker"));
    }
  }
});

test("饼图组合标签与滚动图例、横条标签与长类目按需启用", async (t) => {
  const pie = updateChartElement(createChart(size, "pieChart"), {
    title: "分布",
    categories: ["甲", "乙", "丙", "丁", "戊", "己"],
    series: [{ name: "金额", values: [1, 2, 3, 4, 5, 6] }],
    showCatName: true,
    showDataLabels: true,
    showPercent: true,
  });
  const [output] = await roundTrip(t, [pie]);
  const option = buildChartOption(output, []);
  assert.ok(option?.legend && !Array.isArray(option.legend));
  assert.equal(option.legend.type, "scroll");
  const slice = seriesOf(output)[0];
  assert.ok(slice.type === "pie" && Array.isArray(slice.center));
  assert.ok(parseFloat(String(slice.center[1])) > 44);
  assert.equal(slice.label?.formatter, "{b}: {c} ({d}%)");
  const bar = updateChartElement(createChart(size, "barChart"), {
    barDir: "bar",
    dataLabelPosition: "inEnd",
    categories: ["长类目".repeat(15)],
  });
  assert.equal(seriesOf(bar)[0].label?.position, "insideRight");
  const axis = buildChartOption(bar, [])?.yAxis;
  assert.ok(axis && !Array.isArray(axis));
  assert.equal(axis.axisLabel?.hideOverlap, true);
  assert.equal(axis.axisLabel?.overflow, "truncate");
});

test("七种图表实际输出 SVG，面积图无标记时仍有标签，缩放后字体与标题保留", async () => {
  await import("../../src/components/slide/PptxChartElement.js");
  const { init } = await import("echarts/core");
  for (const kind of [
    "lineChart",
    "areaChart",
    "barChart",
    "pieChart",
    "doughnutChart",
    "scatterChart",
    "bubbleChart",
  ] as const) {
    const instance = init(null, undefined, { renderer: "svg", ssr: true, width: 500, height: 300 });
    try {
      const chart = updateChartElement(createChart(size, kind), {
        title: "季度趋势",
        showDataLabels: true,
        showCatName: true,
        marker: false,
      });
      const option = buildChartOption(chart, [], "monospace");
      assert.ok(option);
      instance.setOption(option, true);
      instance.resize({ width: 440, height: 260 });
      const svg = instance.renderToSVGString();
      assert.match(svg, /width="440"/);
      assert.match(svg, /季度趋势/);
      assert.match(svg, /monospace/);
      assert.doesNotMatch(svg, /NaN|Infinity/);
      if (kind === "lineChart" || kind === "areaChart") assert.match(svg, /一季度: 24/);
    } finally {
      instance.dispose();
    }
  }
});
