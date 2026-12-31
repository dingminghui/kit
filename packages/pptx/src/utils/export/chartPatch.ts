import type { Element } from "@xmldom/xmldom";
import JSZip from "jszip";
import type { BubbleChartProperties, ScatterChartProperties } from "pptxtojson";
import type { ChartElement } from "../chartEdit.js";
import { CHART_NS } from "../chartOoxml.js";
import type { ObjectPatch } from "./ooxml.js";
import { append, R, readXml, serialize } from "./ooxml.js";

type NumericChart = ScatterChartProperties | BubbleChartProperties;

function relatedPart(root: Element, name: string, rels: Element) {
  const id = root.getElementsByTagNameNS(CHART_NS, name)[0]?.getAttributeNS(R, "id");
  const target = Array.from(rels.children)
    .find((rel) => rel.getAttribute("Id") === id)
    ?.getAttribute("Target");
  if (!target) throw new Error("演示文稿缺少图表关系 " + name);
  return target.replace(/^\.\.\//, "ppt/").replace(/^\//, "");
}

function child(parent: Element, name: string) {
  const node = Array.from(parent.children).find((el) => el.tagName === "c:" + name);
  if (!node) throw new Error("图表缺少节点 " + name);
  return node;
}

function writeBubbleStyle(plot: Element, chart: BubbleChartProperties) {
  const axis = child(plot, "axId");
  const { bubbleScale, showNegBubbles, sizeRepresents } = chart;
  const settings = {
    bubbleScale,
    showNegBubbles: showNegBubbles === undefined ? undefined : Number(showNegBubbles),
    sizeRepresents,
  };
  for (const [name, val] of Object.entries(settings)) {
    if (val !== undefined) plot.insertBefore(append(plot, "c:" + name, { val }), axis);
  }
}

function columnName(index: number) {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  }
  return name;
}

// xmldom 每移除一个子节点都会重排索引，大量坐标点和工作表行适合整体替换。
function replaceContainer(node: Element) {
  const empty = node.cloneNode(false) as Element;
  node.parentNode!.replaceChild(empty, node);
  return empty;
}

function writeValues(series: Element, name: string, column: string, values: number[]) {
  const ref = child(child(series, name), "numRef");
  child(ref, "f").textContent = `Sheet1!$${column}$2:$${column}$${Math.max(2, values.length + 1)}`;
  const cache = replaceContainer(child(ref, "numCache"));
  append(cache, "c:formatCode").textContent = "General";
  append(cache, "c:ptCount", { val: values.length });
  values.forEach((value, idx) => {
    append(append(cache, "c:pt", { idx }), "c:v").textContent = String(value);
  });
}

function writeColumns(sheet: Element, plot: Element, chart: NumericChart) {
  const original = sheet.getElementsByTagName("sheetData")[0];
  const header = original.children[0];
  const data = replaceContainer(original);
  const series = Array.from(plot.getElementsByTagName("c:ser"));
  const columns: number[][] = [chart.data[0].values.map((p) => p.x)];
  // 保留原工作表的系列名和纵坐标列，额外的横坐标追加到末尾，避免刷新时重新共用 A 列。
  for (const [i, row] of chart.data.entries()) {
    const y = row.values.map((p) => p.y);
    writeValues(series[i], "yVal", columnName(columns.length), y);
    columns.push(y);
    if (chart.chartType === "bubbleChart") {
      const sizes = chart.data[i].values.map((p) => p.size);
      writeValues(series[i], "bubbleSize", columnName(columns.length), sizes);
      columns.push(sizes);
    }
  }
  for (const [i, row] of chart.data.entries()) {
    const x = i === 0 ? columns[0] : row.values.map((p) => p.x);
    const column = i === 0 ? "A" : columnName(columns.length);
    writeValues(series[i], "xVal", column, x);
    if (!i) continue;
    const cell = append(header, "c", { r: column + "1", t: "inlineStr" });
    append(append(cell, "is"), "t").textContent = row.key + " 横坐标";
    columns.push(x);
  }

  const count = Math.max(...columns.map((col) => col.length));
  const names = columns.map((_, i) => columnName(i));
  sheet.getElementsByTagName("dimension")[0].setAttribute("ref", `A1:${names.at(-1)}${count + 1}`);
  header.removeAttribute("spans");
  data.appendChild(header);
  for (let i = 0; i < count; i++) {
    const row = append(data, "row", { r: i + 2 });
    columns.forEach((values, j) => {
      if (i < values.length)
        append(append(row, "c", { r: names[j] + (i + 2) }), "v").textContent = String(values[i]);
    });
  }
}

async function patchNumericChart(
  zip: JSZip,
  path: string,
  root: Element,
  chart: NumericChart,
  rewriteValues: boolean,
) {
  const plot = root.getElementsByTagNameNS(CHART_NS, chart.chartType)[0];
  if (chart.chartType === "bubbleChart") writeBubbleStyle(plot, chart);
  else if (chart.style) child(plot, "scatterStyle").setAttribute("val", chart.style);
  if (!rewriteValues) return;
  const rels = await readXml(zip, path.replace("charts/", "charts/_rels/") + ".rels");
  const bookPath = relatedPart(root, "externalData", rels);
  const file = zip.file(bookPath);
  if (!file) throw new Error("演示文稿缺少图表工作簿 " + bookPath);
  const workbook = await JSZip.loadAsync(await file.async("uint8array"));
  const sheetPath = "xl/worksheets/sheet1.xml";
  const sheet = await readXml(workbook, sheetPath);
  writeColumns(sheet, plot, chart);
  workbook.file(sheetPath, serialize(sheet));
  zip.file(bookPath, await workbook.generateAsync({ type: "uint8array" }));
}

function bindAxis(template: Element, id: string, crossId: string, secondary: boolean) {
  const axis = secondary ? (template.cloneNode(true) as Element) : template;
  child(axis, "axId").setAttribute("val", id);
  child(axis, "crossAx").setAttribute("val", crossId);
  if (!secondary) return;
  if (axis.localName === "catAx") {
    child(axis, "delete").setAttribute("val", "1");
    child(axis, "axPos").setAttribute("val", "t");
  } else {
    child(axis, "axPos").setAttribute("val", "r");
    child(axis, "crosses").setAttribute("val", "max");
    const grid = axis.getElementsByTagName("c:majorGridlines")[0];
    if (grid) axis.removeChild(grid);
  }
  template.parentNode!.insertBefore(axis, template.nextSibling);
  return axis;
}

function writeSecondaryAxis(axis: Element, chart: ChartElement) {
  const scaling = child(axis, "scaling");
  for (const tag of ["max", "min"]) {
    const existing = scaling.getElementsByTagName("c:" + tag)[0];
    if (existing) scaling.removeChild(existing);
  }
  if (chart.secondaryAxisMaxY !== undefined)
    append(scaling, "c:max", { val: chart.secondaryAxisMaxY });
  if (chart.secondaryAxisMinY !== undefined)
    append(scaling, "c:min", { val: chart.secondaryAxisMinY });
  const format = child(axis, "numFmt");
  format.setAttribute("formatCode", chart.secondaryAxisNumFmtY ?? "General");
  const original = axis.getElementsByTagName("c:title")[0];
  if (original) axis.removeChild(original);
  if (chart.secondaryAxisTitleY) {
    const title = append(axis, "c:title");
    axis.insertBefore(title, format);
    const rich = append(append(title, "c:tx"), "c:rich");
    append(rich, "a:bodyPr");
    append(rich, "a:lstStyle");
    append(append(append(rich, "a:p"), "a:r"), "a:t").textContent = chart.secondaryAxisTitleY;
  }
}

function patchAxes(root: Element, chart: Extract<ChartElement, { chartType: "comboChart" }>) {
  const { groups, primaryAxisId } = chart;
  const area = root.getElementsByTagNameNS(CHART_NS, "plotArea")[0];
  const category = child(area, "catAx");
  const value = child(area, "valAx");
  const plots = Array.from(area.children).filter((node) => node.tagName.endsWith("Chart"));
  const used = new Set<string>();
  const categories = new Map<string, string>();
  const pairs = new Map<string, string[]>();
  let next = 1;

  function uniqueId(preferred: string | undefined) {
    if (
      preferred &&
      /^(0|[1-9]\d*)$/.test(preferred) &&
      Number(preferred) <= 4294967295 &&
      !used.has(preferred)
    ) {
      used.add(preferred);
      return preferred;
    }
    while (used.has(String(next))) next++;
    const id = String(next++);
    used.add(id);
    return id;
  }

  // 主轴可能属于第二个图组，先绑定主轴模板，保持图组和工作表列的原始顺序。
  const ordered: { axisIds: string[]; plot?: Element }[] = groups.map((group, i) => ({
    axisIds: group.axisIds,
    plot: plots[i],
  }));
  if (primaryAxisId) {
    const main = ordered.findIndex((row) => row.axisIds.at(-1) === primaryAxisId);
    if (main >= 0) ordered.unshift(...ordered.splice(main, 1));
    else ordered.unshift({ axisIds: [groups[0].axisIds[0], primaryAxisId] });
  }
  for (const [i, group] of ordered.entries()) {
    const key = group.axisIds.join(",");
    let ids = pairs.get(key);
    if (!ids) {
      const [x, y] = group.axisIds;
      const categoryKey = y === undefined ? "" : x;
      const yId = uniqueId(y ?? x);
      let xId = categories.get(categoryKey);
      if (!xId) {
        xId = uniqueId(categoryKey);
        categories.set(categoryKey, xId);
        bindAxis(category, xId, yId, i > 0);
      }
      const cloned = bindAxis(value, yId, xId, i > 0);
      if (cloned) writeSecondaryAxis(cloned, chart);
      ids = [xId, yId];
      pairs.set(key, ids);
    }
    // pptxgenjs 为二维图也写入了第三个系列轴引用，重新绑定时只保留实际存在的两根轴。
    const plot = group.plot;
    if (!plot) continue;
    for (const node of Array.from(plot.children)) {
      if (node.tagName === "c:axId") plot.removeChild(node);
    }
    for (const val of ids) append(plot, "c:axId", { val });
  }
}

function patchChartStyle(root: Element, chart: ChartElement) {
  if (chart.showGridlines === false) {
    for (const grid of Array.from(root.getElementsByTagName("c:majorGridlines"))) {
      if (grid.parentNode?.nodeName === "c:valAx") grid.parentNode.removeChild(grid);
    }
  }
  for (const plot of Array.from(root.getElementsByTagName("c:barChart"))) {
    if (chart.gapWidth !== undefined)
      child(plot, "gapWidth").setAttribute("val", String(chart.gapWidth));
    if (chart.overlap !== undefined)
      child(plot, "overlap").setAttribute("val", String(chart.overlap));
  }
  // 生成库对部分类别固定写入标签开关，并可能丢弃位置；需同时更新图级、系列和数据点。
  for (const [name, flag] of [
    ["showCatName", chart.showCatName],
    ["showSerName", chart.showSerName],
    ["showVal", chart.showDataLabels],
    ["showPercent", chart.showPercent],
  ] as const) {
    if (flag === undefined) continue;
    for (const node of Array.from(root.getElementsByTagName("c:" + name)))
      node.setAttribute("val", String(Number(flag)));
  }
  if (chart.dataLabelPosition) {
    for (const node of Array.from(root.getElementsByTagName("c:showLegendKey"))) {
      const labels = node.parentNode as Element;
      const existing = Array.from(labels.children).find((el) => el.tagName === "c:dLblPos");
      if (existing) existing.setAttribute("val", chart.dataLabelPosition);
      else labels.insertBefore(append(labels, "c:dLblPos", { val: chart.dataLabelPosition }), node);
    }
  }
}

export function createChartPatch(chart: ChartElement): ObjectPatch["chart"] {
  let rewriteValues = false;
  if (chart.chartType === "scatterChart" || chart.chartType === "bubbleChart") {
    const first = chart.data[0].values;
    rewriteValues = chart.data.some(
      ({ values }) =>
        values.length !== first.length || values.some((point, i) => point.x !== first[i].x),
    );
    if (chart.chartType === "bubbleChart") {
      // 生成库将气泡的零值写成空单元格，解析时整个数据点都会丢失。
      rewriteValues ||= chart.data.some((row) => row.values.some((p) => p.size === 0 || p.y === 0));
    }
  } else if (
    chart.chartType !== "comboChart" &&
    !chart.showCatName &&
    !chart.showPercent &&
    !chart.dataLabelPosition &&
    chart.showGridlines !== false &&
    chart.gapWidth === undefined &&
    chart.overlap === undefined
  )
    return;

  return async (zip, frame, rels) => {
    const path = relatedPart(frame, "chart", rels);
    const root = await readXml(zip, path);
    if (chart.chartType === "comboChart") patchAxes(root, chart);
    else if (chart.chartType === "scatterChart" || chart.chartType === "bubbleChart")
      await patchNumericChart(zip, path, root, chart, rewriteValues);
    patchChartStyle(root, chart);
    zip.file(path, serialize(root));
  };
}
