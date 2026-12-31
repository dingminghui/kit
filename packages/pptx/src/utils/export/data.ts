import type PptxGenJS from "pptxgenjs";
import type { Border, Chart, ChartGroup, Table, TableCell } from "pptxtojson";
import type { ChartElement } from "../chartEdit.js";
import { htmlToRuns, normalizeColor } from "../htmlToRuns.js";
import { createChartPatch } from "./chartPatch.js";
import type { Warn } from "./styles.js";
import { pxToIn, verticalAlign } from "./styles.js";

function border(edge?: Border): PptxGenJS.BorderProps {
  const color = normalizeColor(edge?.borderColor);
  if (!edge?.borderWidth || !color || color.transparency === 100) return { type: "none" };
  return {
    type: edge.borderType === "solid" ? "solid" : "dash",
    pt: edge.borderWidth,
    color: color.color,
  };
}

function resolveCellBorder(
  table: Table,
  rowIndex: number,
  colIndex: number,
  cell: TableCell,
  side: keyof Table["borders"],
): PptxGenJS.BorderProps {
  let edge = cell.borders?.[side];
  if (!edge && side === "right" && (cell.colSpan ?? 1) > 1) {
    const endCol = colIndex + (cell.colSpan ?? 1) - 1;
    edge = table.data[rowIndex]?.[endCol]?.borders?.right;
  }
  if (!edge && side === "bottom" && (cell.rowSpan ?? 1) > 1) {
    const endRow = rowIndex + (cell.rowSpan ?? 1) - 1;
    edge = table.data[endRow]?.[colIndex]?.borders?.bottom;
  }
  return border(edge ?? table.borders?.[side]);
}

function exportCell(
  cell: TableCell,
  table: Table,
  rowIndex: number,
  colIndex: number,
  warn: Warn,
): PptxGenJS.TableCell {
  const rawRuns = htmlToRuns(cell.text, warn);
  const cellColor = normalizeColor(cell.fontColor);
  const runs = rawRuns.map((run) => {
    const nextOptions: PptxGenJS.TextPropsOptions = { ...run.options };
    if (cell.fontBold && nextOptions.bold === undefined) nextOptions.bold = true;
    if (cellColor && nextOptions.color === undefined) {
      nextOptions.color = cellColor.color;
      if (cellColor.transparency > 0) nextOptions.transparency = cellColor.transparency;
    }
    return { ...run, options: nextOptions };
  });
  const firstRun = runs[0]?.options;
  const { margins: m } = cell;
  return {
    text: runs.length ? runs : "",
    options: {
      colspan: cell.colSpan,
      rowspan: cell.rowSpan,
      align: firstRun?.align,
      valign: verticalAlign(cell.vAlign),
      fontSize: firstRun?.fontSize,
      fontFace: firstRun?.fontFace,
      bold: cell.fontBold ?? firstRun?.bold,
      color: cellColor?.color ?? firstRun?.color,
      fill: normalizeColor(cell.fillColor),
      margin: [pxToIn(m?.t ?? 3.6), pxToIn(m?.r ?? 7.2), pxToIn(m?.b ?? 3.6), pxToIn(m?.l ?? 7.2)],
      border: [
        resolveCellBorder(table, rowIndex, colIndex, cell, "top"),
        resolveCellBorder(table, rowIndex, colIndex, cell, "right"),
        resolveCellBorder(table, rowIndex, colIndex, cell, "bottom"),
        resolveCellBorder(table, rowIndex, colIndex, cell, "left"),
      ],
    },
  };
}

function normalizeTracks(tracks: number[], count: number, totalPx: number) {
  if (count <= 0) return [];
  const fallback = totalPx / count;
  return Array.from({ length: count }, (_, index) => {
    const value = tracks[index];
    return pxToIn(value && value > 0 ? value : fallback);
  });
}

export function addTable(
  slide: PptxGenJS.Slide,
  table: Table,
  box: PptxGenJS.PositionProps,
  warn: Warn,
  objectName?: string,
) {
  const rows: PptxGenJS.TableRow[] = table.data.map((row, rowIndex) =>
    row
      .map((cell, colIndex) => ({ cell, colIndex }))
      .filter(({ cell }) => !cell.hMerge && !cell.vMerge)
      .map(({ cell, colIndex }) => exportCell(cell, table, rowIndex, colIndex, warn)),
  );
  if (!rows[0]?.length) {
    warn("空表格未导出", "table-empty-skipped", "skipped");
    return;
  }
  const colCount = table.colWidths.length || table.data[0]?.length || 0;
  slide.addTable(rows, {
    ...box,
    objectName,
    autoPage: false,
    colW: normalizeTracks(table.colWidths, colCount, table.width),
    rowH: normalizeTracks(table.rowHeights, table.data.length, table.height),
  });
}

const charts: Partial<Record<Chart["chartType"], PptxGenJS.CHART_NAME>> = {
  barChart: "bar",
  lineChart: "line",
  pieChart: "pie",
  doughnutChart: "doughnut",
  areaChart: "area",
  scatterChart: "scatter",
  bubbleChart: "bubble",
};

function chartSeries(
  chart: Exclude<ChartElement, { chartType: "comboChart" }> | ChartGroup,
): PptxGenJS.IChartMulti | undefined {
  const type = charts[chart.chartType];
  if (!type) return;
  const colors = chart.colors
    .map((value) => normalizeColor(value)?.color)
    .filter((value): value is string => !!value);
  const options: PptxGenJS.IChartOpts = {};
  if (colors.length) options.chartColors = colors;
  if (chart.chartType === "scatterChart" || chart.chartType === "bubbleChart") {
    const first = chart.data.find((row) => row.values.length);
    if (!first) return;
    if (chart.chartType === "scatterChart" && chart.style) {
      options.lineSize = chart.style === "marker" ? 0 : 2;
      options.lineDataSymbol = /marker/i.test(chart.style) ? "circle" : "none";
      const smooth = "smooth" in chart ? chart.smooth : undefined;
      options.lineSmooth = smooth ?? chart.style.startsWith("smooth");
    }
    const x = first.values.map((point) => point.x);
    const data: PptxGenJS.OptsChartData[] = [{ name: "横坐标", values: x }];
    for (const series of chart.data) {
      const row: PptxGenJS.OptsChartData = {
        name: series.key,
        values: series.values.map((point) => point.y),
      };
      if (type === "bubble")
        row.sizes = series.values.map((point) => ("size" in point ? Number(point.size) : 1));
      data.push(row);
    }
    return { type, data, options };
  }
  if (!chart.data[0]?.values.length) return;
  const data = chart.data.map((series) => ({
    name: series.key,
    labels: series.values.map((point) => series.xlabels[point.x] ?? point.x),
    values: series.values.map((point) => point.y),
  }));
  if (chart.barDir) options.barDir = chart.barDir;
  if (chart.grouping) options.barGrouping = chart.grouping;
  if (chart.holeSize) options.holeSize = parseFloat(chart.holeSize) || undefined;
  return { type, data, options };
}

export function addChart(
  slide: PptxGenJS.Slide,
  chart: ChartElement,
  box: PptxGenJS.PositionProps,
  warn: Warn,
  objectName?: string,
) {
  const options: PptxGenJS.IChartOpts = {
    ...box,
    objectName,
    showLegend: chart.showLegend !== false,
    catAxisLabelFontSize: 10,
    valAxisLabelFontSize: 10,
  };
  if (chart.title?.trim()) {
    options.showTitle = true;
    options.title = chart.title;
  }
  if (chart.axisTitleX) {
    options.showCatAxisTitle = true;
    options.catAxisTitle = chart.axisTitleX;
  }
  if (chart.axisTitleY) {
    options.showValAxisTitle = true;
    options.valAxisTitle = chart.axisTitleY;
  }
  if (chart.axisMinY !== undefined) options.valAxisMinVal = chart.axisMinY;
  if (chart.axisMaxY !== undefined) options.valAxisMaxVal = chart.axisMaxY;
  if (chart.axisNumFmtY) options.valAxisLabelFormatCode = chart.axisNumFmtY;
  if (chart.showGridlines === false) options.valGridLine = { style: "none" };
  if (chart.showCatName !== undefined) options.showLabel = chart.showCatName;
  if (chart.showSerName !== undefined) options.showSerName = chart.showSerName;
  if (chart.smooth !== undefined) options.lineSmooth = chart.smooth;
  if (chart.gapWidth !== undefined) options.barGapWidthPct = chart.gapWidth;
  if (chart.overlap !== undefined) options.barOverlapPct = chart.overlap;
  if (options.showLegend) {
    options.legendPos = chart.legendPos ?? "b";
    options.legendFontSize = 10;
  }
  if (chart.showPercent) {
    options.showPercent = true;
    if (chart.chartType === "pieChart" || chart.chartType === "doughnutChart")
      options.dataLabelFormatCode = "0%";
  }
  if (chart.dataLabelFormatCode) options.dataLabelFormatCode = chart.dataLabelFormatCode;
  if (chart.showDataLabels) options.showValue = true;
  if (chart.dataLabelPosition) options.dataLabelPosition = chart.dataLabelPosition;
  if (chart.dataLabelColor) options.dataLabelColor = normalizeColor(chart.dataLabelColor)?.color;

  if (chart.chartType !== "comboChart") {
    const series = chartSeries(chart);
    if (series) {
      slide.addChart(series.type, series.data, { ...options, ...series.options });
      return createChartPatch(chart);
    }
    if (!charts[chart.chartType])
      warn(`暂不支持此图表类型（${chart.chartType}），已跳过`, "chart-unsupported", "skipped");
    else warn("图表缺少数据，已跳过", "chart-empty-skipped", "skipped");
    return;
  }
  const groups = chart.groups.flatMap((group) => {
    const series = chartSeries(group);
    return series ? [{ group, series }] : [];
  });
  const main = groups[0];
  if (!main) {
    warn("组合图没有可导出的系列，已跳过", "chart-empty-skipped", "skipped");
    return;
  }
  const compatible = groups.filter(({ series }) => ["bar", "line", "area"].includes(series.type));
  if (compatible.length < 2 || !compatible.includes(main)) {
    slide.addChart(main.series.type, main.series.data, { ...options, ...main.series.options });
    warn("组合图仅导出首个可用图表组", "chart-combo-primary", "lossy");
    return createChartPatch({ ...chart, ...main.group });
  }
  if (compatible.length !== chart.groups.length)
    warn("组合图仅保留有数据的柱形、折线与面积图组", "chart-combo-partial", "lossy");
  // 多组图表在 4.x 运行时从第二个参数读取选项，类型声明仍要求传入数组。
  slide.addChart(
    compatible.map(({ series }) => series),
    options as unknown as [],
  );
  return createChartPatch({ ...chart, groups: compatible.map(({ group }) => group) });
}
