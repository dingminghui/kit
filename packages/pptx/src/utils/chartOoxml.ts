import type { Element } from "@xmldom/xmldom";
import type { ChartItem } from "pptxtojson";
import type { ChartElement } from "./chartEdit.js";

export const CHART_NS = "http://schemas.openxmlformats.org/drawingml/2006/chart";
const DRAWING_NS = "http://schemas.openxmlformats.org/drawingml/2006/main";

function children(node: Element | undefined, name: string, ns = CHART_NS) {
  return Array.from(node?.children ?? []).filter(
    (child) => child.namespaceURI === ns && child.localName === name,
  );
}

function child(node: Element | undefined, name: string, ns = CHART_NS): Element | undefined {
  return children(node, name, ns)[0];
}

function position<T extends string>(node: Element | undefined, allowed: T[]) {
  return allowed.find((value) => value === node?.getAttribute("val"));
}

function fillCategories(item: ChartItem, series: Element) {
  const ref = child(child(series, "cat"), "multiLvlStrRef");
  const cache = child(ref, "multiLvlStrCache");
  if (!cache) return;
  const labels = new Map<string, string[]>();
  for (const level of children(cache, "lvl")) {
    for (const point of children(level, "pt")) {
      const index = point.getAttribute("idx");
      const value = child(point, "v")?.textContent?.trim();
      if (!index || !value || item.xlabels[index]) continue;
      const parts = labels.get(index) ?? [];
      parts.push(value);
      labels.set(index, parts);
    }
  }
  for (const [index, parts] of labels) item.xlabels[index] = parts.join(" ");
}

function hasHiddenLine(series: Element) {
  const line = child(child(series, "spPr"), "ln", DRAWING_NS);
  return line?.getAttribute("w") === "0" || !!child(line, "noFill", DRAWING_NS);
}

function readFlag(node: Element | undefined) {
  if (!node) return;
  const value = node.getAttribute("val");
  return value === null || value === "1" || value === "true";
}

function readLabels(chart: ChartElement, labels: Element) {
  // pptxgenjs 在饼图和环形图中写入固定的默认值，实际格式以数据点的覆盖项为准。
  const point = child(labels, "dLbl");
  const setting = (name: string) => child(point, name) ?? child(labels, name);
  for (const [field, tag] of [
    ["showDataLabels", "showVal"],
    ["showPercent", "showPercent"],
    ["showCatName", "showCatName"],
    ["showSerName", "showSerName"],
  ] as const) {
    const value = readFlag(setting(tag));
    if (value !== undefined) chart[field] ??= value;
  }
  const code = setting("numFmt")?.getAttribute("formatCode");
  if (code) chart.dataLabelFormatCode ??= code;
  const pos = position(setting("dLblPos"), [
    "ctr",
    "inEnd",
    "outEnd",
    "bestFit",
    "t",
    "b",
    "l",
    "r",
  ]);
  if (pos) chart.dataLabelPosition ??= pos;
  const color = setting("txPr")
    ?.getElementsByTagNameNS(DRAWING_NS, "srgbClr")[0]
    ?.getAttribute("val");
  if (color && /^[\da-f]{6}$/i.test(color)) chart.dataLabelColor ??= "#" + color;
}

function titleText(parent: Element | undefined) {
  const tx = child(child(parent, "title"), "tx");
  const rich = child(tx, "rich");
  if (rich) {
    const paragraphs = children(rich, "p", DRAWING_NS);
    return (paragraphs.length ? paragraphs : [rich])
      .map((p) =>
        Array.from(p.getElementsByTagNameNS(DRAWING_NS, "t"), (node) => node.textContent).join(""),
      )
      .join("\n")
      .trim();
  }
  const cache = child(child(tx, "strRef"), "strCache");
  return children(cache, "pt")
    .map((pt) => child(pt, "v")?.textContent)
    .join("")
    .trim();
}

function readNumber(parent: Element | undefined, tag: string) {
  const value = child(parent, tag)?.getAttribute("val")?.trim().replace(/%$/, "");
  if (value && Number.isFinite(Number(value))) return Number(value);
}

function readAxes(chart: ChartElement, area: Element | undefined) {
  const values = children(area, "valAx");
  const id = (axis: Element) => child(axis, "axId")?.getAttribute("val");
  const pos = (axis: Element) => child(axis, "axPos")?.getAttribute("val");
  let category = child(area, "catAx") ?? child(area, "dateAx");
  if (chart.chartType === "scatterChart" || chart.chartType === "bubbleChart") {
    const xId = child(child(area, chart.chartType), "axId")?.getAttribute("val");
    category =
      values.find((axis) => xId && id(axis) === xId) ?? values.find((axis) => pos(axis) === "b");
    if (!category && values.length > 1) category = values[0];
  }
  const xTitle = titleText(category);
  if (xTitle) chart.axisTitleX = xTitle;
  const axes = values.filter((axis) => axis !== category);
  const main = axes.find((axis) => pos(axis) === "l" || pos(axis) === "b") ?? axes[0];
  if (!main) return;
  const primaryId = id(main);
  if (
    chart.chartType === "comboChart" &&
    primaryId &&
    primaryId !== chart.groups[0]?.axisIds.at(-1)
  )
    chart.primaryAxisId = primaryId;
  chart.showGridlines = !!child(main, "majorGridlines");
  for (const axis of axes) {
    const primary = axis === main;
    const title = titleText(axis);
    const code = child(axis, "numFmt")?.getAttribute("formatCode");
    const scaling = child(axis, "scaling");
    const min = readNumber(scaling, "min");
    const max = readNumber(scaling, "max");
    if (title) chart[primary ? "axisTitleY" : "secondaryAxisTitleY"] = title;
    if (code) chart[primary ? "axisNumFmtY" : "secondaryAxisNumFmtY"] = code;
    if (min !== undefined) chart[primary ? "axisMinY" : "secondaryAxisMinY"] = min;
    if (max !== undefined) chart[primary ? "axisMaxY" : "secondaryAxisMaxY"] = max;
  }
}

export function applyChartOoxml(chart: ChartElement, root: Element) {
  const source = child(root, "chart");
  if (!source) return;
  const legend = child(source, "legend");
  chart.showLegend = !!legend;
  const legendPos = position(child(legend, "legendPos"), ["b", "t", "l", "r", "tr"]);
  if (legendPos) chart.legendPos = legendPos;
  const title = titleText(source);
  if (title) chart.title = title;
  readAxes(chart, child(source, "plotArea"));

  const plots = Array.from(child(source, "plotArea")?.children ?? []);
  const groups = chart.chartType === "comboChart" ? chart.groups : [chart];
  for (const group of groups) {
    const index = plots.findIndex(
      (plot) => plot.namespaceURI === CHART_NS && plot.localName === group.chartType,
    );
    if (index < 0) continue;
    const [plot] = plots.splice(index, 1);
    if (group.chartType === "bubbleChart") {
      const scale = readNumber(plot, "bubbleScale");
      if (scale !== undefined) group.bubbleScale = scale;
      const represents = position(child(plot, "sizeRepresents"), ["area", "w"]);
      if (represents) group.sizeRepresents = represents;
      const negative = readFlag(child(plot, "showNegBubbles"));
      if (negative !== undefined) group.showNegBubbles = negative;
    }
    const series = children(plot, "ser");
    if (group.chartType === "barChart") {
      const gap = readNumber(plot, "gapWidth");
      const overlap = readNumber(plot, "overlap");
      if (gap !== undefined) chart.gapWidth ??= gap;
      if (overlap !== undefined) chart.overlap ??= overlap;
    }
    if (group.chartType === "lineChart" || group.chartType === "scatterChart") {
      const smooth = readFlag(
        series.map((node) => child(node, "smooth")).find(Boolean) ?? child(plot, "smooth"),
      );
      if (smooth !== undefined) chart.smooth ??= smooth;
      if (group.chartType === "scatterChart") {
        const style = position(child(plot, "scatterStyle"), [
          "marker",
          "line",
          "lineMarker",
          "smooth",
          "smoothMarker",
        ]);
        if (style) group.style = style;
      }
    }
    for (const [i, node] of series.entries()) {
      const item = group.data[i];
      if (item && "xlabels" in item) fillCategories(item, node);
      const labels = child(node, "dLbls");
      if (labels) readLabels(chart, labels);
    }
    const labels = child(plot, "dLbls");
    if (labels) readLabels(chart, labels);
    if (group.chartType === "scatterChart" && series.length && series.every(hasHiddenLine)) {
      group.style = "marker";
    }
  }
}
