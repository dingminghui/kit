import type {
  BarSeriesOption,
  LineSeriesOption,
  PieSeriesOption,
  ScatterSeriesOption,
} from "echarts/charts";
import type {
  GridComponentOption,
  LegendComponentOption,
  TooltipComponentOption,
} from "echarts/components";
import type { ComposeOption } from "echarts/core";
import type { Chart, ChartGroup, CommonChart } from "pptxtojson";
import type { ChartElement } from "./chartEdit.js";
import { chartColor } from "./chartEdit.js";
import { clamp } from "./source.js";

export type PptxEChartsOption = ComposeOption<
  | BarSeriesOption
  | LineSeriesOption
  | PieSeriesOption
  | ScatterSeriesOption
  | GridComponentOption
  | LegendComponentOption
  | TooltipComponentOption
>;

type Group = Exclude<Chart, { chartType: "comboChart" }> | ChartGroup;
type SeriesOption = BarSeriesOption | LineSeriesOption | PieSeriesOption | ScatterSeriesOption;

function isStacked(group: Group) {
  return (
    "grouping" in group && (group.grouping === "stacked" || group.grouping === "percentStacked")
  );
}

function isPercentStacked(group: Group) {
  return "grouping" in group && group.grouping === "percentStacked";
}

function formatNumber(value: number) {
  return Number(value.toPrecision(4)).toString();
}

function collectCategories(groups: Group[]) {
  const categories = new Map<string, string>();
  for (const group of groups) {
    for (const item of group.data) {
      if (!("xlabels" in item)) continue;
      for (const point of item.values) {
        if (typeof point.x === "string") {
          categories.set(point.x, item.xlabels[point.x] ?? categories.get(point.x) ?? point.x);
        }
      }
    }
  }
  const keys = [...categories.keys()].sort((a, b) => Number(a) - Number(b));
  return { keys, labels: keys.map((key) => categories.get(key) ?? key) };
}

function legendLayout(chart: ChartElement, fontSize: number) {
  const legend: LegendComponentOption = {
    show: chart.showLegend !== false,
    itemWidth: fontSize * 0.9,
    itemHeight: fontSize * 0.7,
    textStyle: { fontSize },
  };
  const center = ["50%", "50%"];
  const grid = {
    top: Math.max(16, fontSize * 1.6),
    left: Math.max(12, fontSize),
    right: Math.max(12, fontSize),
    bottom: Math.max(12, fontSize),
    containLabel: true,
  };
  if (legend.show) {
    const pos = chart.legendPos ?? "b";
    if (pos === "l" || pos === "r" || pos === "tr") {
      const side = pos === "l" ? "left" : "right";
      legend.orient = "vertical";
      legend[side] = 2;
      legend.top = pos === "tr" ? 2 : "middle";
      grid[side] += Math.min(chart.width * 0.25, fontSize * 6);
      center[0] = pos === "l" ? "60%" : "40%";
    } else {
      const side = pos === "t" ? "top" : "bottom";
      legend[side] = 2;
      grid[side] = Math.max(28, fontSize * 2.6);
      center[1] = pos === "t" ? "56%" : "44%";
    }
  }
  return { legend, center, grid };
}

function buildPieOption(
  chart: Extract<ChartElement, CommonChart>,
  themeColors: string[],
  fontSize: number,
): PptxEChartsOption | null {
  const first = chart.data[0];
  if (!first?.values.length) return null;
  const { legend, center } = legendLayout(chart, fontSize);
  const inside =
    chart.chartType === "doughnutChart" ||
    chart.dataLabelPosition === "ctr" ||
    chart.dataLabelPosition === "inEnd" ||
    chart.dataLabelPosition === "bestFit";
  const rings = chart.chartType === "doughnutChart" ? chart.data : [first];
  const percent = Number.parseFloat(chart.holeSize ?? "");
  const hole = Number.isFinite(percent) ? clamp(percent, 10, 90) : 50;
  const outer = 68;
  const inner = chart.chartType === "doughnutChart" ? (outer * hole) / 100 : 0;
  const step = (outer - inner) / Math.max(1, rings.length);

  const series: PieSeriesOption[] = rings.map((ring, ringIndex) => {
    const r0 = inner + step * ringIndex;
    const r1 = r0 + step;
    return {
      type: "pie",
      name: ring.key || `系列 ${ringIndex + 1}`,
      center,
      percentPrecision: 0,
      radius: chart.chartType === "doughnutChart" ? [`${r0}%`, `${r1}%`] : `${outer}%`,
      label: {
        show: Boolean(chart.showDataLabels || chart.showPercent),
        position: inside ? "inside" : "outside",
        color: chart.dataLabelColor,
        fontSize: Math.max(9, fontSize * 0.9),
        formatter: chart.showPercent ? "{d}%" : "{c}",
      },
      data: ring.values
        .filter((point) => Number.isFinite(point.y) && point.y !== 0)
        .map((point, index) => ({
          name: ring.xlabels[point.x] ?? point.x,
          value: Math.abs(point.y),
          itemStyle: { color: chartColor(chart.colors, themeColors, index) },
        })),
    };
  });

  if (!series.some((item) => item.data && item.data.length > 0)) return null;

  return {
    animation: false,
    tooltip: { trigger: "item" },
    legend,
    series,
  };
}

function resolveBarLabelPosition(stacked: boolean, horizontal: boolean) {
  if (stacked) return "inside" as const;
  if (horizontal) return "right" as const;
  return "top" as const;
}

function resolvePercentTotals(group: Group) {
  const totals = new Map<string, number>();
  if (!isPercentStacked(group)) return totals;
  for (const item of group.data) {
    for (const point of item.values) {
      if (typeof point.x === "string" && Number.isFinite(point.y)) {
        totals.set(point.x, (totals.get(point.x) ?? 0) + Math.abs(point.y));
      }
    }
  }
  return totals;
}

export function buildChartOption(
  chart: ChartElement,
  themeColors: string[],
): PptxEChartsOption | null {
  const fontSize = clamp(Math.min(chart.width, chart.height) / 22, 9, 13);

  if (
    chart.chartType === "pieChart" ||
    chart.chartType === "pie3DChart" ||
    chart.chartType === "doughnutChart"
  ) {
    return buildPieOption(chart, themeColors, fontSize);
  }

  const groups: Group[] = chart.chartType === "comboChart" ? chart.groups : [chart];
  if (groups.some((group) => !/^(bar|line|area|scatter|bubble)(3D)?Chart$/.test(group.chartType))) {
    return null;
  }

  const { keys, labels } = collectCategories(groups);
  const isNumericX = keys.length === 0;
  const horizontal = groups.some((group) => "barDir" in group && group.barDir === "bar");
  const axisIds: string[] = [];
  for (const group of groups) {
    const axisId = "axisIds" in group ? (group.axisIds.at(-1) ?? "0") : "0";
    if (!axisIds.includes(axisId)) axisIds.push(axisId);
  }

  let bubbleMax = 0;
  for (const group of groups) {
    if (group.chartType !== "bubbleChart") continue;
    for (const item of group.data) {
      for (const point of item.values) {
        if (Number.isFinite(point.size)) bubbleMax = Math.max(bubbleMax, Math.abs(point.size));
      }
    }
  }

  const series: SeriesOption[] = [];
  let colorIndex = 0;

  for (const [groupIndex, group] of groups.entries()) {
    const axisId = "axisIds" in group ? (group.axisIds.at(-1) ?? "0") : "0";
    const valueAxisIndex = Math.max(0, axisIds.indexOf(axisId));
    const stacked = isStacked(group);
    const percent = isPercentStacked(group);
    const totals = resolvePercentTotals(group);
    const stackKey = stacked ? `stack-${groupIndex}` : undefined;
    const labelConfig = {
      show: Boolean(chart.showDataLabels),
      color: chart.dataLabelColor,
      fontSize: Math.max(9, fontSize * 0.85),
      formatter: (params: { value?: unknown }) => {
        const raw = Array.isArray(params.value) ? params.value[1] : params.value;
        if (typeof raw !== "number" || !Number.isFinite(raw)) return "";
        return percent ? `${formatNumber(raw)}%` : formatNumber(raw);
      },
    };

    group.data.forEach((item, seriesIndex) => {
      const color = group.colors[seriesIndex] || chartColor(chart.colors, themeColors, colorIndex);
      colorIndex++;
      const name = String(item.key || `系列 ${series.length + 1}`);
      const axisProp = horizontal ? { xAxisIndex: valueAxisIndex } : { yAxisIndex: valueAxisIndex };

      if (group.chartType === "scatterChart" || group.chartType === "bubbleChart") {
        const points = item.values
          .filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y))
          .map((point) => {
            const size = "size" in point && Number.isFinite(point.size) ? point.size : undefined;
            return size !== undefined ? [point.x, point.y, size] : [point.x, point.y];
          });
        if (!points.length) return;
        const isBubble = group.chartType === "bubbleChart";
        const scatterStyle = group.chartType === "scatterChart" ? group.style || "marker" : "";
        const showLine = !isBubble && /line|smooth/i.test(scatterStyle);
        const showMarker = isBubble || /marker/i.test(scatterStyle) || points.length === 1;

        if (showLine) {
          series.push({
            type: "line",
            name,
            smooth: scatterStyle.startsWith("smooth"),
            showSymbol: showMarker,
            symbolSize: Math.max(5, fontSize * 0.6),
            itemStyle: { color },
            lineStyle: { color },
            label: labelConfig,
            data: points,
            ...axisProp,
          });
        } else {
          const scale =
            group.chartType === "bubbleChart" ? clamp((group.bubbleScale ?? 100) / 100, 0.2, 3) : 1;
          series.push({
            type: "scatter",
            name,
            symbol: "circle",
            itemStyle: { color, opacity: isBubble ? 0.85 : 1 },
            label: labelConfig,
            symbolSize: isBubble
              ? (val: number[]) => {
                  const ratio = bubbleMax > 0 ? Math.abs(val[2] ?? 0) / bubbleMax : 0.5;
                  return Math.max(6, Math.sqrt(ratio) * fontSize * 2.8 * scale);
                }
              : Math.max(6, fontSize * 0.7),
            data: points,
            ...axisProp,
          });
        }
        return;
      }

      const byKey = new Map<string, number>();
      for (const point of item.values) {
        if (typeof point.x !== "string" || !Number.isFinite(point.y)) continue;
        const total = totals.get(point.x);
        byKey.set(point.x, total ? (100 * point.y) / total : point.y);
      }
      const values = keys.map((key) => byKey.get(key) ?? 0);
      if (!values.length) return;

      if (group.chartType.startsWith("bar")) {
        series.push({
          type: "bar",
          name,
          stack: stackKey,
          itemStyle: { color },
          label: { ...labelConfig, position: resolveBarLabelPosition(stacked, horizontal) },
          data: values,
          ...axisProp,
        });
        return;
      }

      const isArea = group.chartType.startsWith("area");
      series.push({
        type: "line",
        name,
        stack: stackKey,
        showSymbol: isArea
          ? false
          : Boolean("marker" in group && group.marker) || values.length === 1,
        symbolSize: Math.max(5, fontSize * 0.6),
        itemStyle: { color },
        lineStyle: { color },
        areaStyle: isArea ? { color, opacity: stacked ? 0.9 : 0.5 } : undefined,
        label: { ...labelConfig, position: "top" },
        data: values,
        ...axisProp,
      });
    });
  }

  if (!series.length) return null;

  const valueAxes = axisIds.map((axisId) => {
    const related = groups.filter(
      (group) => ("axisIds" in group ? (group.axisIds.at(-1) ?? "0") : "0") === axisId,
    );
    const percent = related.length > 0 && related.every(isPercentStacked);
    return {
      type: "value" as const,
      max: percent ? 100 : undefined,
      boundaryGap: !percent && isNumericX ? ([0, "10%"] as [number, string]) : undefined,
      axisLabel: {
        fontSize,
        formatter: percent ? "{value}%" : undefined,
      },
      splitLine: { lineStyle: { opacity: 0.25 } },
    };
  });

  const { legend, grid } = legendLayout(chart, fontSize);
  if (axisIds.length > 1) grid.right = Math.max(grid.right, 16, fontSize * 1.2);
  const categoryAxis = isNumericX
    ? {
        type: "value" as const,
        boundaryGap: [0, "10%"] as [number, string],
        axisLabel: { fontSize },
        splitLine: { lineStyle: { opacity: 0.2 } },
      }
    : { type: "category" as const, data: labels, axisLabel: { fontSize } };

  return {
    animation: false,
    tooltip: { trigger: isNumericX ? "item" : "axis" },
    legend,
    grid,
    xAxis: horizontal ? valueAxes : categoryAxis,
    yAxis: horizontal ? categoryAxis : valueAxes,
    series,
  };
}
