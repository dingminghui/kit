import type {
  BarSeriesOption,
  LineSeriesOption,
  PieSeriesOption,
  ScatterSeriesOption,
} from "echarts/charts";
import type {
  GridComponentOption,
  LegendComponentOption,
  TitleComponentOption,
  TooltipComponentOption,
} from "echarts/components";
import type { ComposeOption } from "echarts/core";
import type { Chart, ChartGroup, CommonChart } from "pptxtojson";
import type { ChartElement } from "./chartEdit.js";
import { chartColor } from "./chartEdit.js";
import { formatChartNumber, labelPosition, labelText } from "./chartLabels.js";
import { clamp } from "./source.js";

export type PptxEChartsOption = ComposeOption<
  | BarSeriesOption
  | LineSeriesOption
  | PieSeriesOption
  | ScatterSeriesOption
  | GridComponentOption
  | LegendComponentOption
  | TitleComponentOption
  | TooltipComponentOption
>;

type Group = Exclude<Chart, { chartType: "comboChart" }> | ChartGroup;
type SeriesOption = BarSeriesOption | LineSeriesOption | PieSeriesOption | ScatterSeriesOption;

function valueAxisId(group: Group) {
  if ("axisIds" in group) return group.axisIds.at(-1) ?? "0";
  return "0";
}

function numericSeries(
  group: Extract<Group, { chartType: "scatterChart" | "bubbleChart" }>,
  index: number,
  color: string,
  fontSize: number,
  bubbleMax: number,
  labels: boolean,
  smooth?: boolean,
): LineSeriesOption | ScatterSeriesOption | undefined {
  const points: number[][] = [];
  const bubble = group.chartType === "bubbleChart" ? group : undefined;
  for (const point of group.data[index].values) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    if ("size" in point && Number.isFinite(point.size)) {
      if (bubble?.showNegBubbles === false && point.size < 0) continue;
      points.push([point.x, point.y, point.size]);
    } else points.push([point.x, point.y]);
  }
  if (!points.length && !(bubble?.showNegBubbles === false && group.data[index].values.length))
    return;
  if (group.chartType === "scatterChart" && group.style && /line|smooth/i.test(group.style)) {
    const markers = /marker/i.test(group.style) || points.length === 1;
    return {
      type: "line",
      smooth: smooth ?? group.style.startsWith("smooth"),
      ...lineSymbols(markers, labels, fontSize),
      itemStyle: { color },
      lineStyle: { color },
      data: points,
    };
  }
  const scatter: ScatterSeriesOption = {
    type: "scatter",
    symbol: "circle",
    itemStyle: { color, opacity: bubble ? 0.85 : 1 },
    symbolSize: Math.max(6, fontSize * 0.7),
    data: points,
  };
  if (!bubble) return scatter;
  const scale = clamp((bubble.bubbleScale ?? 100) / 100, 0.2, 3);
  scatter.symbolSize = (value: number[]) => {
    const ratio = bubbleMax > 0 ? Math.abs(value[2] ?? 0) / bubbleMax : 0.5;
    const factor = bubble.sizeRepresents === "w" ? ratio : Math.sqrt(ratio);
    return Math.max(6, factor * fontSize * 2.8 * scale);
  };
  if (bubble.showNegBubbles) {
    scatter.data = points.map((value) => {
      if (value[2] < 0)
        return { value, itemStyle: { color: "transparent", borderColor: color, borderWidth: 1.5 } };
      return value;
    });
  }
  return scatter;
}

function isStacked(group: Group) {
  return (
    "grouping" in group && (group.grouping === "stacked" || group.grouping === "percentStacked")
  );
}

function isPercentStacked(group: Group) {
  return "grouping" in group && group.grouping === "percentStacked";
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

function legendLayout(chart: ChartElement, fontSize: number, count: number) {
  const legend: LegendComponentOption = {
    show: chart.showLegend !== false,
    itemWidth: fontSize * 0.9,
    itemHeight: fontSize * 0.7,
    textStyle: { fontSize },
  };
  if (count > 5 || chart.width < fontSize * (count * 5 + 2) || chart.height < fontSize * 10)
    legend.type = "scroll";
  const center = ["50%", "50%"];
  const grid = {
    top: Math.max(16, fontSize * 1.6),
    left: Math.max(12, fontSize),
    right: Math.max(12, fontSize),
    bottom: Math.max(12, fontSize),
    outerBoundsMode: "same" as const,
    outerBoundsContain: "axisLabel" as const,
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
  let title: TitleComponentOption | undefined;
  const text = chart.title?.trim();
  if (text) {
    const size = Math.round(fontSize * 1.3);
    const space = size * 1.4 * text.split("\n").length + 6;
    title = {
      text,
      left: "center",
      top: 0,
      textStyle: { fontSize: size, width: Math.max(1, chart.width - 12), overflow: "truncate" },
    };
    if (legend.show && typeof legend.top === "number") legend.top += space;
    grid.top += space;
    center[1] =
      Math.min(70, parseFloat(center[1]) + (50 * space) / Math.max(1, chart.height)) + "%";
  }
  return { legend, center, grid, title };
}

function buildPieOption(
  chart: Extract<ChartElement, CommonChart>,
  themeColors: string[],
  fontSize: number,
): PptxEChartsOption | null {
  const first = chart.data[0];
  if (!first?.values.length) return null;
  const { legend, center, title } = legendLayout(chart, fontSize, first.values.length);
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
        show: Boolean(
          chart.showDataLabels || chart.showPercent || chart.showCatName || chart.showSerName,
        ),
        position: inside ? "inside" : "outside",
        color: chart.dataLabelColor,
        fontSize: Math.max(9, fontSize * 0.9),
        formatter: labelText(chart, "{a}", "{b}", "{c}", "{d}%") || "{c}",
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
    ...(title && { title }),
    animation: false,
    tooltip: { trigger: "item" },
    legend,
    series,
  };
}

function barSpacing(chart: ChartElement, count: number, stacked: boolean) {
  const spacing: Pick<BarSeriesOption, "barGap" | "barCategoryGap"> = {};
  const overlap = clamp(chart.overlap ?? 0, -100, 100);
  if (chart.overlap !== undefined) spacing.barGap = `${-overlap}%`;
  if (chart.gapWidth !== undefined) {
    // OOXML 以单根柱宽为基准，ECharts 以整个类目带宽为基准。
    const gap = clamp(chart.gapWidth, 0, 500);
    const bars = stacked ? 100 : 100 + (count - 1) * (100 - overlap);
    spacing.barCategoryGap = `${(100 * gap) / (gap + bars)}%`;
  }
  return spacing;
}

function lineSymbols(markers: boolean, labels: boolean, fontSize: number) {
  // ECharts 将标签挂在标记上，关闭标记时仍需保留零尺寸的标签载体。
  return {
    showSymbol: markers || labels,
    symbolSize: markers ? Math.max(5, fontSize * 0.6) : 0,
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

function axisName(name: string | undefined, fontSize: number) {
  if (!name) return {};
  return {
    name,
    nameLocation: "middle" as const,
    nameGap: fontSize * 2.5,
    nameTextStyle: { fontSize },
  };
}

export function buildChartOption(
  chart: ChartElement,
  themeColors: string[],
  fontFamily?: string,
): PptxEChartsOption | null {
  const option = chartOption(chart, themeColors);
  if (option && fontFamily) option.textStyle = { fontFamily };
  return option;
}

function chartOption(chart: ChartElement, themeColors: string[]): PptxEChartsOption | null {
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
  const axisIds: string[] = chart.primaryAxisId ? [chart.primaryAxisId] : [];
  for (const group of groups) {
    const axisId = valueAxisId(group);
    if (!axisIds.includes(axisId)) axisIds.push(axisId);
  }

  let bubbleMax = 0;
  for (const group of groups) {
    if (group.chartType !== "bubbleChart") continue;
    for (const item of group.data) {
      for (const point of item.values) {
        if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
        if (group.showNegBubbles === false && point.size < 0) continue;
        if (Number.isFinite(point.size)) bubbleMax = Math.max(bubbleMax, Math.abs(point.size));
      }
    }
  }

  const series: SeriesOption[] = [];
  let colorIndex = 0;

  for (const [groupIndex, group] of groups.entries()) {
    const axisId = valueAxisId(group);
    const valueAxisIndex = Math.max(0, axisIds.indexOf(axisId));
    const stacked = isStacked(group);
    const percent = isPercentStacked(group);
    const totals = resolvePercentTotals(group);
    const stackKey = stacked ? `stack-${groupIndex}` : undefined;
    const labelConfig = {
      show: Boolean(chart.showDataLabels || chart.showCatName || chart.showSerName),
      color: chart.dataLabelColor,
      fontSize: Math.max(9, fontSize * 0.85),
      formatter: (params: {
        value?: unknown;
        seriesName?: string;
        name?: string;
        dataIndex?: number;
      }) => {
        const raw = Array.isArray(params.value) ? params.value[1] : params.value;
        if (typeof raw !== "number" || !Number.isFinite(raw)) return "";
        const category = params.name || labels[params.dataIndex ?? -1] || "";
        return labelText(
          chart,
          params.seriesName ?? "",
          category,
          formatChartNumber(raw, chart.dataLabelFormatCode, percent),
        );
      },
    };

    group.data.forEach((item, seriesIndex) => {
      const color = group.colors[seriesIndex] || chartColor(chart.colors, themeColors, colorIndex);
      colorIndex++;
      const name = String(item.key || `系列 ${series.length + 1}`);
      const axisProp = horizontal ? { xAxisIndex: valueAxisIndex } : { yAxisIndex: valueAxisIndex };

      if (group.chartType === "scatterChart" || group.chartType === "bubbleChart") {
        const numeric = numericSeries(
          group,
          seriesIndex,
          color,
          fontSize,
          bubbleMax,
          labelConfig.show,
          chart.smooth,
        );
        if (numeric) series.push({ ...numeric, name, label: labelConfig, ...axisProp });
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
          ...barSpacing(chart, group.data.length, stacked),
          name,
          stack: stackKey,
          itemStyle: { color },
          label: {
            ...labelConfig,
            position: labelPosition(
              chart,
              horizontal,
              resolveBarLabelPosition(stacked, horizontal),
            ),
          },
          data: values,
          ...axisProp,
        });
        return;
      }

      const isArea = group.chartType.startsWith("area");
      const markers =
        !isArea && (Boolean("marker" in group && group.marker) || values.length === 1);
      series.push({
        type: "line",
        name,
        stack: stackKey,
        ...(!isArea && chart.smooth !== undefined && { smooth: chart.smooth }),
        ...lineSymbols(markers, labelConfig.show, fontSize),
        itemStyle: { color },
        lineStyle: { color },
        areaStyle: isArea ? { color, opacity: stacked ? 0.9 : 0.5 } : undefined,
        label: { ...labelConfig, position: labelPosition(chart, horizontal, "top") },
        data: values,
        ...axisProp,
      });
    });
  }

  if (!series.length) return null;

  const valueAxes = axisIds.map((axisId, index) => {
    const related = groups.filter((group) => valueAxisId(group) === axisId);
    const percent = related.length > 0 && related.every(isPercentStacked);
    const name = index ? chart.secondaryAxisTitleY : chart.axisTitleY;
    const min = index ? chart.secondaryAxisMinY : chart.axisMinY;
    const max = index ? chart.secondaryAxisMaxY : chart.axisMaxY;
    const code = index ? chart.secondaryAxisNumFmtY : chart.axisNumFmtY;
    let formatter: string | ((value: number) => string) | undefined;
    if (code && code !== "General") formatter = (value) => formatChartNumber(value, code, percent);
    else if (percent) formatter = "{value}%";
    return {
      type: "value" as const,
      ...axisName(name, fontSize),
      ...(min !== undefined && { min }),
      max: max ?? (percent ? 100 : undefined),
      boundaryGap: !percent && isNumericX ? ([0, "10%"] as [number, string]) : undefined,
      axisLabel: {
        fontSize,
        formatter,
      },
      splitLine: {
        show: index === 0 && chart.showGridlines !== false,
        lineStyle: { opacity: 0.25 },
      },
    };
  });

  const { legend, grid, title } = legendLayout(chart, fontSize, series.length);
  if (chart.axisTitleX) grid[horizontal ? "left" : "bottom"] += fontSize * 2.5;
  if (chart.axisTitleY) grid[horizontal ? "bottom" : "left"] += fontSize * 2.5;
  if (chart.secondaryAxisTitleY && axisIds.length > 1)
    grid[horizontal ? "top" : "right"] += fontSize * 2.5;
  const labelWidth = horizontal
    ? chart.width * 0.28
    : Math.max(fontSize * 3, chart.width / Math.max(1, labels.length) - 8);
  const longLabels = labels.some((label) => label.length * fontSize > labelWidth);
  const categoryName = axisName(chart.axisTitleX, fontSize);
  if (axisIds.length > 1) grid.right = Math.max(grid.right, 16, fontSize * 1.2);
  const categoryAxis = isNumericX
    ? {
        type: "value" as const,
        ...categoryName,
        boundaryGap: [0, "10%"] as [number, string],
        axisLabel: { fontSize },
        splitLine: { lineStyle: { opacity: 0.2 } },
      }
    : {
        type: "category" as const,
        ...categoryName,
        data: labels,
        axisLabel: {
          fontSize,
          ...(longLabels && {
            hideOverlap: true,
            overflow: "truncate" as const,
            width: labelWidth,
          }),
        },
      };

  return {
    ...(title && { title }),
    animation: false,
    tooltip: { trigger: isNumericX ? "item" : "axis" },
    legend,
    grid,
    xAxis: horizontal ? valueAxes : categoryAxis,
    yAxis: horizontal ? categoryAxis : valueAxes,
    series,
  };
}
