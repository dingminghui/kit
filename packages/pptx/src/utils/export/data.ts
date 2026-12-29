import type PptxGenJS from "pptxgenjs";
import type { Border, Chart, Table, TableCell } from "pptxtojson";
import { htmlToRuns, normalizeColor } from "../htmlToRuns.js";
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
};

export function addChart(
  slide: PptxGenJS.Slide,
  chart: Chart,
  box: PptxGenJS.PositionProps,
  warn: Warn,
) {
  const type = charts[chart.chartType];
  if (!type || chart.chartType === "comboChart" || chart.chartType === "bubbleChart") {
    warn(`暂不支持此图表类型（${chart.chartType}），已跳过`, "chart-unsupported", "skipped");
    return;
  }
  if (!chart.data[0]?.values.length) {
    warn("图表缺少数据，已跳过", "chart-empty-skipped", "skipped");
    return;
  }
  const colors = chart.colors
    .map((value) => normalizeColor(value)?.color)
    .filter((value): value is string => !!value);
  const options = { ...box, chartColors: colors.length ? colors : undefined };
  if (chart.chartType === "scatterChart") {
    // pptxgenjs 的散点图使用第一组数据作为所有系列共用的横坐标。
    const x = chart.data[0].values.map((point) => point.x);
    const data = chart.data.map((series) => ({
      name: series.key,
      values: series.values.map((point) => point.y),
    }));
    if (
      chart.data.some(
        (series) =>
          series.values.length !== x.length || series.values.some((point, i) => point.x !== x[i]),
      )
    )
      warn("散点图已统一使用首个系列的横坐标", "chart-scatter-x-unified", "lossy");
    slide.addChart(type, [{ name: "横坐标", values: x }, ...data], options);
    return;
  }
  const data = chart.data.map((series) => ({
    name: series.key,
    labels: series.values.map((point) => series.xlabels[point.x] ?? point.x),
    values: series.values.map((point) => point.y),
  }));
  slide.addChart(type, data, {
    ...options,
    barDir: chart.barDir,
    barGrouping: chart.grouping,
    holeSize: parseFloat(chart.holeSize ?? "") || undefined,
  });
}
