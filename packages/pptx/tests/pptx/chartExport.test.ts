import JSZip from "jszip";
import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { test } from "node:test";
import type { ChartElement } from "../../src/utils/chartEdit.js";
import { createChart } from "../../src/utils/chartEdit.js";
import { readXml } from "../../src/utils/export/ooxml.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { blankSlide } from "../../src/utils/insert.js";
import { normalizePresentation } from "../../src/utils/normalize.js";
import { parsePptx, releasePptxResources } from "../../src/utils/parse.js";

const size = { width: 960, height: 540 };

async function roundTrip(t: TestContext, elements: ChartElement[]) {
  const doc = normalizePresentation({
    size,
    slides: [{ ...blankSlide(), elements }],
    slideTexts: [],
    themeColors: [],
    usedFonts: [],
  });
  const result = await exportPptx(doc);
  assert.deepEqual(result.warnings, []);
  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  return { charts: parsed.slides[0].elements, zip: await JSZip.loadAsync(result.buffer) };
}

test("散点图和气泡图按系列保留不同长度的坐标、零值和负值，并同步内嵌工作表", async (t) => {
  const data = [
    {
      key: "甲",
      values: [
        { x: 0, y: -1, size: 0 },
        { x: 2, y: 3, size: 5 },
      ],
    },
    {
      key: "乙",
      values: [
        { x: -2.5, y: 0, size: -4 },
        { x: 1, y: 5, size: 6 },
        { x: 9, y: 8, size: 7 },
      ],
    },
    { key: "丙", values: [{ x: 42, y: 4, size: 1 }] },
  ];
  const scatterData = data.map(({ key, values }) => ({
    key,
    values: values.map(({ x, y }) => ({ x, y })),
  }));
  const { charts, zip } = await roundTrip(t, [
    createChart(size, "pieChart"),
    { ...createChart(size, "scatterChart"), chartType: "scatterChart", data: scatterData },
    {
      ...createChart(size, "scatterChart"),
      chartType: "bubbleChart",
      data,
      bubbleScale: 145,
      showNegBubbles: true,
      sizeRepresents: "w",
    },
  ]);
  const [, scatter, bubble] = charts;
  assert.ok(scatter.type === "chart" && scatter.chartType === "scatterChart");
  assert.deepEqual(scatter.data, scatterData);
  assert.ok(bubble.type === "chart" && bubble.chartType === "bubbleChart");
  assert.deepEqual(bubble.data, data);
  assert.equal(bubble.bubbleScale, 145);
  assert.equal(bubble.sizeRepresents, "w");
  assert.equal(bubble.showNegBubbles, true);

  for (const file of zip.file(/^ppt\/charts\/chart\d+\.xml$/)) {
    const root = await readXml(zip, file.name);
    if (root.getElementsByTagName("c:pieChart").length) continue;
    const index = file.name.match(/chart(\d+)\.xml$/)![1];
    const workbook = await JSZip.loadAsync(
      await zip.file(`ppt/embeddings/Microsoft_Excel_Worksheet${index}.xlsx`)!.async("uint8array"),
    );
    const sheet = await readXml(workbook, "xl/worksheets/sheet1.xml");
    const cells = new Map(
      Array.from(sheet.getElementsByTagName("c"), (cell) => [
        cell.getAttribute("r"),
        cell.textContent,
      ]),
    );
    const series = root.getElementsByTagName("c:ser");
    assert.equal(series.length, data.length);
    for (const [i, { values }] of data.entries()) {
      for (const [name, key] of [
        ["xVal", "x"],
        ["yVal", "y"],
        ["bubbleSize", "size"],
      ] as const) {
        if (root.getElementsByTagName("c:scatterChart").length && key === "size") continue;
        const node = series[i].getElementsByTagName("c:" + name)[0];
        const formula = node.getElementsByTagName("c:f")[0].textContent;
        const match = formula?.match(/^Sheet1!\$([A-Z]+)\$2:\$\1\$(\d+)$/);
        assert.ok(match);
        assert.equal(Number(match[2]), values.length + 1);
        assert.equal(
          node.getElementsByTagName("c:ptCount")[0].getAttribute("val"),
          String(values.length),
        );
        for (const [j, point] of values.entries())
          assert.equal(cells.get(match[1] + (j + 2)), String(point[key]));
      }
    }
  }
});

test("首个系列为空时仍保留后续系列的独立坐标", async (t) => {
  const data = [
    { key: "甲", values: [] },
    { key: "乙", values: [{ x: 1, y: 2 }] },
  ];
  const {
    charts: [chart],
  } = await roundTrip(t, [
    { ...createChart(size, "scatterChart"), chartType: "scatterChart", data },
  ]);
  assert.ok(chart.type === "chart" && chart.chartType === "scatterChart");
  assert.deepEqual(chart.data, data);
});

test("气泡样式保留显式的关闭设置和默认面积模式", async (t) => {
  const {
    charts: [chart],
  } = await roundTrip(t, [
    {
      ...createChart(size, "scatterChart"),
      chartType: "bubbleChart",
      data: [{ key: "气泡", values: [{ x: 1, y: 2, size: 3 }] }],
      bubbleScale: 100,
      showNegBubbles: false,
      sizeRepresents: "area",
    },
  ]);
  assert.ok(chart.type === "chart" && chart.chartType === "bubbleChart");
  assert.equal(chart.bubbleScale, 100);
  assert.equal(chart.showNegBubbles, false);
  assert.equal(chart.sizeRepresents, "area");
});

for (const category of ["10", "30"]) {
  test(`组合图保留主轴，折线与面积图复用次轴（次轴类目 ID ${category}）`, async (t) => {
    const group = {
      colors: [],
      data: [{ key: "数量", values: [{ x: "0", y: 10 }], xlabels: { "0": "甲" } }],
    };
    const axes = [
      ["10", "20"],
      [category, "40"],
      [category, "40"],
    ];
    const {
      charts: [chart],
      zip,
    } = await roundTrip(t, [
      {
        ...createChart(size, "barChart"),
        chartType: "comboChart",
        groups: [
          { ...group, chartType: "barChart", axisIds: axes[0], seriesIndices: [0] },
          { ...group, chartType: "lineChart", axisIds: axes[1], seriesIndices: [1] },
          { ...group, chartType: "areaChart", axisIds: axes[2], seriesIndices: [2] },
        ],
      },
    ]);
    assert.ok(chart.type === "chart" && chart.chartType === "comboChart");
    assert.deepEqual(
      chart.groups.map((group) => group.axisIds),
      axes,
    );
    const root = await readXml(zip, zip.file(/^ppt\/charts\/chart\d+\.xml$/)[0].name);
    const valAxes = root.getElementsByTagName("c:valAx");
    assert.equal(valAxes.length, 2);
    const right = valAxes[1];
    assert.equal(right.getElementsByTagName("c:axId")[0].getAttribute("val"), "40");
    assert.equal(right.getElementsByTagName("c:axPos")[0].getAttribute("val"), "r");
    assert.equal(right.getElementsByTagName("c:crosses")[0].getAttribute("val"), "max");
    assert.equal(right.getElementsByTagName("c:crossAx")[0].getAttribute("val"), category);
    const catAxes = Array.from(root.getElementsByTagName("c:catAx"));
    assert.deepEqual(
      catAxes.map((axis) => axis.getElementsByTagName("c:axId")[0].getAttribute("val")),
      [...new Set(["10", category])],
    );
  });
}
