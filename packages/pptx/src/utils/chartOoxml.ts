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
  chart.showDataLabels ??= readFlag(setting("showVal"));
  chart.showPercent ??= readFlag(setting("showPercent"));
  chart.dataLabelPosition ??= position(setting("dLblPos"), [
    "ctr",
    "inEnd",
    "outEnd",
    "bestFit",
    "t",
    "b",
    "l",
    "r",
  ]);
  const color = setting("txPr")
    ?.getElementsByTagNameNS(DRAWING_NS, "srgbClr")[0]
    ?.getAttribute("val");
  if (color && /^[\da-f]{6}$/i.test(color)) chart.dataLabelColor ??= "#" + color;
}

export function applyChartOoxml(chart: ChartElement, root: Element) {
  const source = child(root, "chart");
  if (!source) return;
  const legend = child(source, "legend");
  chart.showLegend = !!legend;
  chart.legendPos = position(child(legend, "legendPos"), ["b", "t", "l", "r", "tr"]);

  const plots = Array.from(child(source, "plotArea")?.children ?? []);
  const groups = chart.chartType === "comboChart" ? chart.groups : [chart];
  for (const group of groups) {
    const index = plots.findIndex(
      (plot) => plot.namespaceURI === CHART_NS && plot.localName === group.chartType,
    );
    if (index < 0) continue;
    const [plot] = plots.splice(index, 1);
    const series = children(plot, "ser");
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
