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

function exportCell(cell: TableCell, table: Table): PptxGenJS.TableCell {
  const runs = htmlToRuns(cell.text);
  const { margins: m, borders } = cell;
  const edge = (side: keyof Table["borders"]) => border(borders?.[side] ?? table.borders?.[side]);
  return {
    text: runs.length ? runs : "",
    options: {
      colspan: cell.colSpan,
      rowspan: cell.rowSpan,
      align: runs[0]?.options?.align,
      valign: verticalAlign(cell.vAlign),
      bold: cell.fontBold,
      color: normalizeColor(cell.fontColor)?.color,
      fill: normalizeColor(cell.fillColor),
      margin: [pxToIn(m?.t ?? 3.6), pxToIn(m?.r ?? 7.2), pxToIn(m?.b ?? 3.6), pxToIn(m?.l ?? 7.2)],
      border: [edge("top"), edge("right"), edge("bottom"), edge("left")],
    },
  };
}

export function addTable(
  slide: PptxGenJS.Slide,
  table: Table,
  box: PptxGenJS.PositionProps,
  warn: Warn,
) {
  const rows: PptxGenJS.TableRow[] = table.data.map((row) =>
    row.filter((cell) => !cell.hMerge && !cell.vMerge).map((cell) => exportCell(cell, table)),
  );
  if (!rows[0]?.length) return warn("空表格未导出");
  slide.addTable(rows, {
    ...box,
    autoPage: false,
    colW: table.colWidths.map(pxToIn),
    rowH: table.rowHeights.map(pxToIn),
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
  if (!type || chart.chartType === "comboChart" || chart.chartType === "bubbleChart")
    return warn("暂不支持此图表类型，已跳过");
  if (!chart.data[0]?.values.length) return warn("图表缺少数据，已跳过");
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
      warn("散点图已统一使用首个系列的横坐标");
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
