import type { Chart, ChartItem, CommonChart, ScatterSeries } from "pptxtojson";
import type { PptxSize } from "../types.js";
import { clamp } from "./source.js";

const editableTypes = [
  "barChart",
  "lineChart",
  "pieChart",
  "doughnutChart",
  "areaChart",
  "scatterChart",
  "bubbleChart",
] as const;
export type EditableChartType = (typeof editableTypes)[number];

export interface ChartData {
  categories: string[];
  series: { name: string; values: number[]; xValues?: number[]; sizes?: number[] }[];
}

export interface ChartPatch extends Partial<ChartData>, ChartStyle {
  chartType?: EditableChartType;
  edit?:
    | { type: "addRow" | "addSeries" }
    | { type: "deleteRow" | "deleteSeries"; index: number }
    | { type: "category" | "series"; index: number; name: string }
    | { type: "cell"; row: number; col: number; value: number; axis?: "x" | "y" | "size" };
  colors?: string[];
  barDir?: "col" | "bar";
  grouping?: "clustered" | "stacked" | "percentStacked";
  holeSize?: string | number;
  marker?: boolean;
  scatterStyle?: "marker" | "lineMarker" | "smoothMarker" | "line" | "smooth";
  bubbleScale?: number;
  sizeRepresents?: "area" | "w";
  showNegBubbles?: boolean;
  groupAxes?: ("primary" | "secondary" | 0 | 1)[];
}

interface ChartStyle {
  title?: string;
  showCatName?: boolean;
  showSerName?: boolean;
  dataLabelFormatCode?: string;
  smooth?: boolean;
  showGridlines?: boolean;
  axisTitleX?: string;
  axisTitleY?: string;
  secondaryAxisTitleY?: string;
  axisMinY?: number;
  axisMaxY?: number;
  secondaryAxisMinY?: number;
  secondaryAxisMaxY?: number;
  axisNumFmtY?: string;
  secondaryAxisNumFmtY?: string;
  gapWidth?: number;
  overlap?: number;
  showLegend?: boolean;
  legendPos?: "b" | "t" | "l" | "r" | "tr";
  showDataLabels?: boolean;
  showPercent?: boolean;
  dataLabelColor?: string;
  dataLabelPosition?: "ctr" | "inEnd" | "outEnd" | "bestFit" | "t" | "b" | "l" | "r";
}

export type ChartElement = Chart & ChartStyle & { primaryAxisId?: string };

export function transposeChartData({ categories, series }: ChartData): ChartData {
  const hasX = series.some((item) => item.xValues);
  const hasSizes = series.some((item) => item.sizes);
  return {
    categories: series.map((item) => item.name),
    series: categories.map((name, row) => ({
      name,
      values: series.map((item) => finite(item.values[row], 0)),
      ...(hasX && { xValues: series.map((item, col) => finite(item.xValues?.[row], col + 1)) }),
      ...(hasSizes && { sizes: series.map((item) => finite(item.sizes?.[row], 1)) }),
    })),
  };
}

const defaults = ["#4472c4", "#ed7d31", "#a5a5a5", "#ffc000", "#5b9bd5", "#70ad47"];

export function chartColor(colors: string[], theme: string[], index: number) {
  const palette = theme.length ? theme : defaults;
  return colors[index] || palette[index % palette.length] || defaults[index % defaults.length];
}

function finite(value: number | undefined, fallback: number) {
  return value !== undefined && Number.isFinite(value) ? value : fallback;
}

// 在两种坐标系之间往返时，保留原类目及各系列独立的横坐标。
type CategorySeries = ChartItem & { xValues?: number[]; sizes?: number[] };
type NumericSeries = ScatterSeries & { categories?: string[]; sizes?: number[] };

export function isEditableChartType(type: string): type is EditableChartType {
  return editableTypes.some((kind) => kind === type);
}

export function getChartData(chart: Chart): ChartData | null {
  if (chart.chartType === "scatterChart" || chart.chartType === "bubbleChart") {
    const categories: string[] = [];
    const series = chart.data.map(
      ({ key, values, categories: labels, sizes }: NumericSeries, index) => {
        const xValues = values.map(({ x }, i) => finite(x, i + 1));
        xValues.forEach((x, i) => {
          categories[i] ??= labels?.[i] ?? String(x);
        });
        const item: ChartData["series"][number] = {
          name: key,
          values: values.map(({ y }) => finite(y, 0)),
          xValues,
        };
        if (chart.chartType === "bubbleChart")
          item.sizes = chart.data[index].values.map((point) => finite(point.size, 1));
        else if (sizes) item.sizes = sizes.slice();
        return item;
      },
    );
    return { categories, series };
  }
  if (chart.chartType === "comboChart") return null;
  if (!isEditableChartType(chart.chartType)) return null;
  const labels = new Map<string, string>();
  for (const { values, xlabels } of chart.data)
    for (const { x } of values) labels.set(x, xlabels[x] ?? labels.get(x) ?? x);
  const keys = [...labels.keys()].sort((a, b) => Number(a) - Number(b));
  const series = chart.data.map(({ key, values, xValues, sizes }: CategorySeries) => {
    const byKey = new Map(values.map(({ x, y }) => [x, y]));
    return {
      name: key,
      values: keys.map((x) => finite(byKey.get(x), 0)),
      xValues: xValues?.slice(),
      ...(sizes && { sizes: sizes.slice() }),
    };
  });
  return { categories: keys.map((x) => labels.get(x)!), series };
}

function numericLabel(label: string, index: number) {
  return label.trim() ? finite(Number(label), index + 1) : index + 1;
}

function editData(
  { categories, series }: ChartData,
  edit: NonNullable<ChartPatch["edit"]>,
  colors: string[],
  slices: boolean,
) {
  if ("index" in edit && (!Number.isInteger(edit.index) || edit.index < 0)) return false;
  switch (edit.type) {
    case "addRow":
      categories.push("类目 " + (categories.length + 1));
      for (const item of series) {
        while (item.values.length < categories.length) {
          item.values.push(0);
          item.xValues?.push((item.xValues.at(-1) ?? 0) + 1);
          item.sizes?.push(1);
        }
      }
      break;
    case "addSeries":
      series.push({
        name: "系列 " + (series.length + 1),
        values: categories.map(() => 0),
        xValues: series[0]?.xValues?.slice(),
        ...(series[0]?.sizes && { sizes: categories.map(() => 1) }),
      });
      break;
    case "deleteRow":
      if (categories.length <= 1 || edit.index >= categories.length) return false;
      categories.splice(edit.index, 1);
      for (const item of series) {
        item.values.splice(edit.index, 1);
        item.xValues?.splice(edit.index, 1);
        item.sizes?.splice(edit.index, 1);
      }
      if (slices) colors.splice(edit.index, 1);
      break;
    case "deleteSeries":
      if (series.length <= 1 || !series[edit.index]) return false;
      series.splice(edit.index, 1);
      if (!slices) colors.splice(edit.index, 1);
      break;
    case "series":
      if (!series[edit.index]) return false;
      series[edit.index].name = edit.name;
      break;
    case "category":
      if (edit.index >= categories.length) return false;
      categories[edit.index] = edit.name;
      break;
    case "cell": {
      const item = series[edit.col];
      if (
        !item ||
        !Number.isFinite(edit.value) ||
        !Number.isInteger(edit.row) ||
        edit.row < 0 ||
        edit.row >= categories.length
      )
        return false;
      while (item.values.length <= edit.row) {
        item.values.push(0);
        item.xValues?.push(item.values.length);
        item.sizes?.push(1);
      }
      if (edit.axis === "x") {
        if (!item.xValues) return false;
        item.xValues[edit.row] = edit.value;
      } else if (edit.axis === "size") {
        if (!item.sizes) return false;
        item.sizes[edit.row] = edit.value;
      } else item.values[edit.row] = edit.value;
      break;
    }
  }
  return true;
}

function updateCombo(
  chart: Extract<ChartElement, { chartType: "comboChart" }>,
  patch: ChartPatch,
  style: ChartStyle,
): ChartElement {
  const { groupAxes, colors } = patch;
  if (!colors && !groupAxes && !Object.keys(style).length) return chart;
  const result = { ...chart, ...style, colors: colors?.slice() ?? chart.colors };
  if (!colors && !groupAxes) return result;
  const primary = chart.primaryAxisId ?? chart.groups[0]?.axisIds.at(-1) ?? "2";
  const ids = new Set(chart.groups.flatMap((group) => group.axisIds));
  ids.add(primary);
  let next = 1;
  function newId() {
    while (ids.has(String(next))) next++;
    return String(next++);
  }
  const pairs = chart.groups.map((group) => group.axisIds);
  const main = pairs.find((pair) => pair.at(-1) === primary) ?? [newId(), primary];
  const secondary = pairs.find((pair) => pair.length && pair.at(-1) !== primary) ?? [
    main[0],
    newId(),
  ];
  let offset = 0;
  result.groups = chart.groups.map((group, i) => {
    const axis = groupAxes?.[i];
    let axisIds = group.axisIds;
    if (axis === "secondary" || axis === 1) axisIds = secondary.slice();
    if (axis === "primary" || axis === 0) axisIds = main.slice();
    const palette = colors?.slice(offset, offset + group.data.length) ?? group.colors;
    offset += group.data.length;
    return { ...group, colors: palette, axisIds };
  });
  if (groupAxes) result.primaryAxisId = primary;
  return result;
}

function chartStyle({
  chartType: _type,
  edit: _edit,
  categories: _categories,
  series: _series,
  colors: _colors,
  groupAxes: _axes,
  scatterStyle: _scatter,
  barDir: _dir,
  grouping: _group,
  marker: _marker,
  holeSize: _hole,
  bubbleScale: _scale,
  sizeRepresents: _size,
  showNegBubbles: _negative,
  ...style
}: ChartPatch): ChartStyle {
  return style;
}

export function updateChartElement(chart: ChartElement, patch: ChartPatch): ChartElement {
  const style = chartStyle(patch);
  if (chart.chartType === "comboChart") return updateCombo(chart, patch, style);
  if (!isEditableChartType(chart.chartType)) return chart;
  const chartType = patch.chartType ?? chart.chartType;
  const rebuild = patch.edit || patch.series || patch.categories || chartType !== chart.chartType;
  const current = rebuild ? getChartData(chart) : undefined;
  const colors = (patch.colors ?? chart.colors).slice();
  const slices = chartType === "pieChart" || chartType === "doughnutChart";
  if (patch.edit && current && !editData(current, patch.edit, colors, slices)) return chart;

  const series = patch.series ?? current?.series ?? [];
  const labels = patch.categories ?? current?.categories ?? [];
  const length = series.reduce((n, item) => Math.max(n, item.values.length), labels.length);
  const categories = Array.from({ length }, (_, i) => labels[i] ?? String(i + 1));
  const base = { ...chart, ...style };
  if (base.chartType === "bubbleChart") {
    delete base.bubbleScale;
    delete base.showNegBubbles;
    delete base.sizeRepresents;
  }
  const common =
    chart.chartType === "scatterChart" || chart.chartType === "bubbleChart" ? undefined : chart;
  if (chartType === "scatterChart" || chartType === "bubbleChart") {
    if (base.chartType !== "scatterChart" && base.chartType !== "bubbleChart") {
      delete base.barDir;
      delete base.grouping;
      delete base.holeSize;
      delete base.marker;
    }
    if ("style" in base) delete base.style;
    const points = ({ name, values, xValues }: ChartData["series"][number]) => ({
      key: name,
      categories,
      values: values.map((y, i) => ({
        x: finite(xValues?.[i], numericLabel(categories[i], i)),
        y: finite(y, 0),
      })),
    });
    if (chartType === "bubbleChart") {
      const bubble = chart.chartType === "bubbleChart" ? chart : undefined;
      const data =
        !rebuild && bubble
          ? bubble.data
          : series.map((item) => {
              const row = points(item);
              return {
                ...row,
                values: row.values.map((point, i) => ({
                  ...point,
                  size: finite(item.sizes?.[i], 1),
                })),
              };
            });
      const bubbleScale = patch.bubbleScale ?? bubble?.bubbleScale;
      const sizeRepresents = patch.sizeRepresents ?? bubble?.sizeRepresents;
      const showNegBubbles = patch.showNegBubbles ?? bubble?.showNegBubbles;
      return {
        ...base,
        chartType,
        data,
        colors,
        ...(bubbleScale !== undefined && { bubbleScale }),
        ...(sizeRepresents && { sizeRepresents }),
        ...(showNegBubbles !== undefined && { showNegBubbles }),
      };
    }
    const data =
      !rebuild && chart.chartType === "scatterChart"
        ? chart.data
        : series.map((item) => ({
            ...points(item),
            ...(item.sizes && { sizes: item.sizes.slice() }),
          }));
    let scatter =
      patch.scatterStyle ?? (chart.chartType === "scatterChart" ? chart.style : "marker");
    if (!patch.scatterStyle && patch.smooth !== undefined) {
      const markers = /marker/i.test(scatter ?? "marker");
      scatter = patch.smooth ? "smooth" : "line";
      if (markers) scatter += "Marker";
    }
    if (patch.scatterStyle || chart.chartType !== chartType) delete base.smooth;
    return { ...base, chartType, data, colors, style: scatter };
  }
  const xlabels = Object.fromEntries(categories.map((label, i) => [String(i), label]));
  const data =
    !rebuild && common
      ? common.data
      : series.map(({ name, values, xValues, sizes }): CategorySeries => ({
          key: name,
          xlabels,
          ...(xValues && { xValues: xValues.slice() }),
          ...(sizes && { sizes: sizes.slice() }),
          values: categories.map((_, i) => ({ x: String(i), y: finite(values[i], 0) })),
        }));
  const result: Extract<ChartElement, CommonChart> = {
    ...base,
    chartType,
    data,
    colors,
  };
  if (chartType !== chart.chartType) delete result.style;
  if (chartType === "barChart") result.barDir = patch.barDir ?? common?.barDir ?? "col";
  else delete result.barDir;
  if (chartType === "barChart" || chartType === "areaChart")
    result.grouping = patch.grouping ?? common?.grouping ?? "clustered";
  else if (chartType !== chart.chartType) delete result.grouping;
  if (chartType === "lineChart")
    result.marker = patch.marker ?? common?.marker ?? chart.chartType !== "lineChart";
  else delete result.marker;
  if (chartType === "doughnutChart") {
    const hole = parseFloat(String(patch.holeSize ?? common?.holeSize));
    result.holeSize = String(clamp(finite(hole, 50), 10, 90));
  } else delete result.holeSize;
  return result;
}

export function createChart(
  size: PptxSize,
  chartType: EditableChartType,
  themeColors: string[] = [],
): ChartElement {
  const width = size.width * 0.6;
  const height = size.height * 0.6;
  const palette = themeColors.length >= 10 ? themeColors.slice(4, 10) : themeColors;
  const chart: Chart = {
    type: "chart",
    id: globalThis.crypto.getRandomValues(new Uint32Array(4)).join("-"),
    order: 0,
    left: (size.width - width) / 2,
    top: (size.height - height) / 2,
    width,
    height,
    chartType: "barChart",
    data: [],
    colors: Array.from({ length: 6 }, (_, i) => palette[i] || defaults[i]),
  };
  const series = [
    { name: "系列 1", values: [24, 38, 32, 46] },
    { name: "系列 2", values: [16, 26, 22, 34] },
  ];
  if (chartType === "pieChart" || chartType === "doughnutChart") series.pop();
  return updateChartElement(chart, {
    chartType,
    categories: ["一季度", "二季度", "三季度", "四季度"],
    series,
  });
}
