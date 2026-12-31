import JSZip from "jszip";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEditorRuntime } from "../../src/editor/runtime.js";
import type { ChartElement, ChartPatch, EditableChartType } from "../../src/utils/chartEdit.js";
import { createChart, getChartData, updateChartElement } from "../../src/utils/chartEdit.js";
import { buildChartOption } from "../../src/utils/chartOption.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { blankSlide } from "../../src/utils/insert.js";
import { normalizePresentation } from "../../src/utils/normalize.js";
import { parsePptx, releasePptxResources } from "../../src/utils/parse.js";

const size = { width: 960, height: 540 };
const kinds: EditableChartType[] = [
  "barChart",
  "areaChart",
  "lineChart",
  "pieChart",
  "doughnutChart",
  "scatterChart",
  "bubbleChart",
];

function deck() {
  return { size, slides: [blankSlide()], slideTexts: [""], themeColors: [], usedFonts: [] };
}

test("七种图表均居中创建，示例数据可渲染，来回切换保留全部系列", () => {
  for (const kind of kinds) {
    let chart = createChart(size, kind, ["#abcdef"]);
    assert.equal(chart.chartType, kind);
    assert.equal(chart.left * 2 + chart.width, size.width);
    assert.equal(chart.top * 2 + chart.height, size.height);
    assert.equal(chart.colors[0], "#abcdef");
    assert.ok("data" in chart && chart.data.length && chart.data[0].values.length);
    assert.equal(
      typeof chart.data[0].values[0].x,
      kind === "scatterChart" || kind === "bubbleChart" ? "number" : "string",
    );
    const before = getChartData(chart)!;
    for (const chartType of kinds) {
      chart = updateChartElement(chart, { chartType });
      assert.equal(chart.chartType, chartType);
      assert.ok(buildChartOption(chart, []));
      const after = getChartData(chart)!;
      assert.deepEqual(after.categories, before.categories);
      assert.deepEqual(
        after.series.map((s) => s.values),
        before.series.map((s) => s.values),
      );
    }
  }
});

test("散点图保留独立横坐标，分类图表兼容非数字标签和稀疏索引", () => {
  const chart = updateChartElement(createChart(size, "scatterChart"), {
    categories: ["甲", "乙"],
    series: [
      { name: "A", xValues: [-1.5, 3], values: [4, -2] },
      { name: "B", xValues: [0, 6], values: [9, 5] },
    ],
  });
  const bar = updateChartElement(chart, { chartType: "barChart" });
  const back = updateChartElement(bar, { chartType: "scatterChart" });
  assert.deepEqual(getChartData(back), getChartData(chart));
  const moved = updateChartElement(back, {
    edit: { type: "cell", axis: "x", row: 0, col: 1, value: 7 },
  });
  assert.deepEqual(getChartData(moved)?.series[1].xValues, [7, 6]);
  const sparse = updateChartElement(
    {
      ...bar,
      chartType: "lineChart",
      data: [
        { key: "甲", xlabels: { "3": "三" }, values: [{ x: "3", y: 4 }] },
        { key: "乙", xlabels: { "1": "一" }, values: [{ x: "1", y: 2 }] },
      ],
    },
    { chartType: "scatterChart" },
  );
  assert.deepEqual(
    getChartData(sparse)?.series.map((s) => s.values),
    [
      [0, 4],
      [2, 0],
    ],
  );
});

test("增删行列、重命名与配色同步更新，原对象不变", () => {
  const original = createChart(size, "barChart");
  const before = structuredClone(original);
  let chart = updateChartElement(original, {
    colors: ["#123456", "#abcdef"],
    barDir: "bar",
    grouping: "percentStacked",
  });
  function edit(edit: NonNullable<ChartPatch["edit"]>) {
    chart = updateChartElement(chart, { edit });
  }
  edit({ type: "addRow" });
  edit({ type: "addSeries" });
  edit({ type: "category", index: 4, name: "全年" });
  edit({ type: "series", index: 2, name: "净额" });
  edit({ type: "cell", row: 4, col: 2, value: -11.5 });
  edit({ type: "deleteRow", index: 0 });
  edit({ type: "deleteSeries", index: 0 });
  assert.deepEqual(original, before);
  assert.ok(chart.chartType === "barChart");
  assert.equal(chart.barDir, "bar");
  assert.equal(chart.grouping, "percentStacked");
  assert.equal(chart.colors[0], "#abcdef");
  assert.equal(chart.data.length, 2);
  assert.equal(chart.data[1].key, "净额");
  assert.equal(chart.data[0].xlabels["3"], "全年");
  assert.deepEqual(chart.data[1].values.at(-1), { x: "3", y: -11.5 });
  const axis = buildChartOption(chart, [])?.xAxis;
  assert.ok(Array.isArray(axis));
  assert.equal(axis[0].axisLabel?.formatter, "{value}%");
  assert.equal(
    updateChartElement(chart, { edit: { type: "cell", row: 0, col: 0, value: NaN } }),
    chart,
  );
});

test("空数据、单点、负数和非有限数字的标签布局安全，组合图不切换类型", () => {
  for (const kind of kinds) {
    const chart = createChart(size, kind);
    const empty = updateChartElement(chart, { series: [], categories: [] });
    assert.equal(buildChartOption(empty, []), null);
    const single = updateChartElement(empty, {
      showDataLabels: true,
      categories: ["甲"],
      series: [{ name: "A", values: [-7], xValues: [NaN] }],
    });
    const option = buildChartOption(single, []);
    assert.ok(Array.isArray(option?.series));
    const first = option.series[0];
    assert.equal(first.label?.show, true);
    if (first.type === "pie") {
      assert.equal(first.label?.formatter, "{c}");
      assert.deepEqual(first.data?.[0], {
        name: "甲",
        value: 7,
        itemStyle: { color: chart.colors[0] },
      });
    } else {
      const formatter = first.label?.formatter;
      assert.ok(typeof formatter === "function");
      assert.equal(Reflect.apply(formatter, undefined, [{ value: first.data?.[0] }]), "-7");
    }
    assert.doesNotMatch(JSON.stringify(option), /NaN|Infinity|null/);
  }
  const combo: ChartElement = {
    ...createChart(size, "barChart"),
    chartType: "comboChart",
    groups: [],
  };
  assert.equal(getChartData(combo), null);
  assert.equal(updateChartElement(combo, { chartType: "lineChart" }), combo);
});

test("样式编辑保留原数据，环形图按扇区调整配色，折线标记可切换", () => {
  const ring = createChart(size, "doughnutChart");
  assert.ok(ring.chartType === "doughnutChart");
  const styled = updateChartElement(ring, { holeSize: "65%", showDataLabels: true });
  assert.ok(styled.chartType === "doughnutChart");
  assert.equal(styled.holeSize, "65");
  assert.equal(styled.data, ring.data);
  const next = updateChartElement(styled, { edit: { type: "deleteRow", index: 0 } });
  assert.equal(next.colors[0], ring.colors[1]);
  const rings = buildChartOption(next, [])?.series;
  assert.ok(Array.isArray(rings));
  assert.equal(rings[0].label?.show, true);
  assert.equal(rings[0].data?.length, 3);
  const line = updateChartElement(next, { chartType: "lineChart", marker: false });
  for (const marker of [false, true]) {
    const series = buildChartOption(updateChartElement(line, { marker }), [])?.series;
    assert.ok(Array.isArray(series) && series[0].type === "line");
    assert.equal(Boolean(series[0].showSymbol && series[0].symbolSize), marker);
    assert.equal(series[0].data?.length, 3);
  }
  const area = updateChartElement(line, { chartType: "areaChart", grouping: "stacked" });
  assert.ok(area.chartType === "areaChart");
  assert.equal(area.grouping, "stacked");
});

test("编辑器命令同步索引、选中状态、撤销重做，并跳过锁定元素", () => {
  const runtime = createEditorRuntime({ initialPresentation: deck() });
  try {
    const { insertChart, updateChart, undo, redo, setElementLocked } = runtime.commands;
    insertChart(undefined, { name: "季度分析", left: 42 });
    const [selected] = runtime.read().selectedElements;
    assert.equal(selected.type, "chart");
    assert.equal(selected.left, 42);
    updateChart(selected.uid, {
      categories: ["春季", "夏季"],
      series: [{ name: "销售", values: [-5, 8] }],
    });
    const edited = runtime.read().presentation;
    assert.match(edited.slideTexts[0], /销售\n春季\n-5/);
    undo();
    assert.doesNotMatch(runtime.read().presentation.slideTexts[0], /销售/);
    redo();
    assert.deepEqual(runtime.read().presentation, edited);
    setElementLocked(selected.uid, true);
    const locked = runtime.read();
    updateChart(selected.uid, { chartType: "pieChart" });
    assert.equal(runtime.read().version, locked.version);
  } finally {
    runtime.dispose();
  }
});

test("七种图表导出保留类目，重新解析保留系列和数值", async () => {
  const charts = kinds.map((kind) =>
    updateChartElement(createChart(size, kind), {
      categories: ["春季", "夏季", "秋季"],
      series: [{ name: "合计", values: [9, 3, 7] }],
      grouping: "stacked",
      holeSize: 60,
      marker: true,
    }),
  );
  const result = await exportPptx(
    normalizePresentation({
      ...deck(),
      slides: charts.map((chart) => ({ ...blankSlide(), elements: [chart] })),
    }),
  );
  const zip = await JSZip.loadAsync(result.buffer);
  const parsed = await parsePptx(result.buffer);
  try {
    for (const [i, chart] of charts.entries()) {
      const item = parsed.slides[i].elements.find((el) => el.type === "chart");
      assert.ok(item?.type === "chart");
      assert.equal(item.chartType, chart.chartType);
      const data = getChartData(item)!;
      if (item.chartType === "scatterChart" || item.chartType === "bubbleChart") {
        assert.deepEqual(data.series[0].xValues, [1, 2, 3]);
      } else if (item.chartType === "pieChart" || item.chartType === "doughnutChart") {
        assert.deepEqual(data.categories, ["春季", "夏季", "秋季"]);
      } else {
        // pptxtojson 未解析多级分类缓存，直接验证导出的类目。
        const xml = await zip.file(`ppt/charts/chart${i + 1}.xml`)!.async("string");
        assert.match(xml, /<c:cat>.*春季.*夏季.*秋季.*<\/c:cat>/s);
      }
      assert.equal(data.series[0].name, "合计");
      assert.deepEqual(data.series[0].values, [9, 3, 7]);
    }
  } finally {
    releasePptxResources(parsed);
  }
});

test("buildChartOption 为七种图表及堆叠、数值标签生成有效 ECharts 配置", () => {
  for (const kind of kinds) {
    const chart = updateChartElement(createChart(size, kind, ["#224466", "#88aa22"]), {
      showDataLabels: true,
    });
    const option = buildChartOption(chart, ["#224466", "#88aa22"]);
    assert.ok(option, `预期 ${kind} 生成 ECharts 配置`);
    assert.equal(option.animation, false);
    const series = Array.isArray(option.series) ? option.series : [];
    assert.ok(series.length > 0);
    assert.equal(series[0].label?.show, true);
  }
  const stacked = updateChartElement(createChart(size, "barChart"), {
    barDir: "bar",
    grouping: "percentStacked",
  });
  const stackedOption = buildChartOption(stacked, []);
  assert.ok(stackedOption);
  assert.ok(Array.isArray(stackedOption.xAxis));
  assert.equal(stackedOption.xAxis[0].max, 100);
});
