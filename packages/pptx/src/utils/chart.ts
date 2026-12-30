import type { Chart, ChartGroup, CommonChart, ScatterPoint } from "pptxtojson";
import type { ChartElement } from "./chartEdit.js";
import { chartColor } from "./chartEdit.js";
import { clamp } from "./source.js";

type Group = Exclude<Chart, { chartType: "comboChart" }> | ChartGroup;
type Point = ScatterPoint;
interface Legend {
  label: string;
  color: string;
}
interface Series extends Legend {
  group: Group;
  index: number;
  axis: string;
  values: { x: string | number; y: number; base: number; size?: number }[];
}
interface Mark {
  path: string;
  fill: string;
  stroke?: string;
  opacity?: number;
}

interface Layout {
  font: number;
  marks: Mark[];
  dots: (Point & { radius: number; color: string })[];
  grid: string[];
  axes: string[];
  labels: (Point & { text: string; anchor: "start" | "end" | "middle" })[];
  legend: (Point & Legend)[];
  dataLabels: (Point & { text: string })[];
}

function dataLabel(layout: Layout, point: Point, value: number, percent = false) {
  if (!Number.isFinite(value)) return;
  const text = String(Number(value.toPrecision(6))) + (percent ? "%" : "");
  layout.dataLabels.push({ ...point, text });
}

function niceAxis(values: number[], percent = false) {
  let min = 0;
  let max = 0;
  for (const value of values) {
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  // 归一化后各项相加可能略大于 100，避免坐标轴因此多出一档。
  if (percent) {
    min = min < 0 ? -100 : 0;
    max = max > 0 || !min ? 100 : 0;
  }
  if (min === max) max = 1;
  const rough = (max - min) / 5;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((n) => n * power >= rough) ?? 10) * power || 1;
  const low = Math.floor(min / step);
  const high = Math.ceil(max / step);
  const ticks = Array.from({ length: high - low + 1 }, (_, i) => {
    const value = (low + i) * step;
    const text = Number(value.toPrecision(5)).toString();
    return { value, text: percent ? text + "%" : text };
  });
  return { ticks, ratio: (value: number) => (value / step - low) / (high - low) };
}

function isStacked(group: Group) {
  return (
    "grouping" in group && (group.grouping === "stacked" || group.grouping === "percentStacked")
  );
}

function normalize(chart: Chart, theme: string[]) {
  const groups: Group[] = chart.chartType === "comboChart" ? chart.groups : [chart];
  const series: Series[] = [];
  const categories = new Map<string, string>();
  const colorAt = (i: number) => chartColor(chart.colors, theme, i);
  for (const group of groups) {
    const axis = "axisIds" in group ? (group.axisIds.at(-1) ?? "") : "";
    const stacked = isStacked(group);
    const totals = new Map<string, number>();
    const positive = new Map<string, number>();
    const negative = new Map<string, number>();
    if ("grouping" in group && group.grouping === "percentStacked") {
      for (const item of group.data)
        for (const { x, y } of item.values) {
          totals.set(x, (totals.get(x) ?? 0) + Math.abs(y));
        }
    }
    group.data.forEach((item, index) => {
      const values: Series["values"] = [];
      for (const point of item.values) {
        const { x, y } = point;
        if (!Number.isFinite(y)) continue;
        if (typeof x === "number") {
          if (!Number.isFinite(x)) continue;
          const size = "size" in point ? point.size : undefined;
          if (group.chartType === "bubbleChart" && !group.showNegBubbles && (size ?? 0) < 0)
            continue;
          values.push({ x, y, size, base: 0 });
          continue;
        }
        if ("xlabels" in item) categories.set(x, item.xlabels[x] ?? categories.get(x) ?? x);
        const sum = y < 0 ? negative : positive;
        const total = totals.get(x);
        const value = total ? (100 * y) / total : y;
        const base = sum.get(x) ?? 0;
        if (stacked) sum.set(x, base + value);
        values.push({ x, y: base + value, base });
      }
      const color = group.colors[index] || colorAt(series.length);
      series.push({
        group,
        axis,
        index,
        label: String(item.key || `系列 ${series.length + 1}`),
        color,
        values,
      });
    });
  }
  return { series, categories, colorAt };
}

function arc(cx: number, cy: number, r: number, hole: number, start: number, end: number) {
  const at = (a: number, radius: number) =>
    `${cx + radius * Math.cos(a)} ${cy + radius * Math.sin(a)}`;
  // 两段弧也能表示只有一个非零数据点的整圆。
  const mid = (start + end) / 2;
  const outer = `M${at(start, r)}A${r} ${r} 0 0 1 ${at(mid, r)}A${r} ${r} 0 0 1 ${at(end, r)}`;
  if (!hole) return outer + `L${cx} ${cy}Z`;
  return (
    outer +
    `L${at(end, hole)}A${hole} ${hole} 0 0 0 ${at(mid, hole)}A${hole} ${hole} 0 0 0 ${at(start, hole)}Z`
  );
}

function pie(
  layout: Layout,
  chart: CommonChart & { showDataLabels?: boolean },
  width: number,
  height: number,
  colorAt: (i: number) => string,
) {
  const radius = Math.min(width, height) * 0.45;
  const rings = chart.chartType === "doughnutChart" ? chart.data : chart.data.slice(0, 1);
  const percent = parseFloat(chart.holeSize ?? "");
  const hole = Number.isFinite(percent) ? clamp(percent / 100, 0, 0.95) : 0.5;
  const inner = chart.chartType === "doughnutChart" ? radius * hole : 0;
  const thickness = (radius - inner) / Math.max(1, rings.length);
  rings.forEach(({ values }, ring) => {
    let start = -Math.PI / 2;
    const total = values.reduce((sum, { y }) => (Number.isFinite(y) ? sum + Math.abs(y) : sum), 0);
    if (!total) return;
    const r = inner + thickness * ring;
    values.forEach(({ y }, i) => {
      if (!y || !Number.isFinite(y)) return;
      const end = start + (Math.abs(y) / total) * 2 * Math.PI;
      layout.marks.push({
        path: arc(width / 2, height / 2, r + thickness, r, start, end),
        fill: colorAt(i),
      });
      const mid = (start + end) / 2;
      const distance = r + thickness * (r ? 0.5 : 0.65);
      if (chart.showDataLabels && (end - start) * distance > layout.font * 1.5)
        dataLabel(
          layout,
          {
            x: width / 2 + distance * Math.cos(mid),
            y: height / 2 + distance * Math.sin(mid),
          },
          y,
        );
      start = end;
    });
  });
}

function addLegend(layout: Layout, items: Legend[], width: number, height: number) {
  const { font } = layout;
  const cols = Math.max(1, Math.min(items.length, Math.floor(width / (font * 7))));
  const rows = Math.ceil(items.length / cols);
  const bottom = Math.max(height * 0.65, height - font * 1.7 * rows);
  const gap = width / cols;
  items.forEach(({ label, color }, i) => {
    const y = bottom + (Math.floor(i / cols) + 0.5) * font * 1.7;
    if (y >= height) return;
    const limit = Math.max(2, Math.floor((gap / font - 1.8) / 0.58));
    const short = label.length > limit ? label.slice(0, limit - 1) + "…" : label;
    layout.legend.push({ x: font * 0.6 + (i % cols) * gap, y, label: short, color });
  });
  return bottom;
}

function line(points: Point[], smooth = false) {
  return points
    .map(({ x, y }, i) => {
      if (!i) return `M${x} ${y}`;
      if (!smooth) return `L${x} ${y}`;
      const prev = points[i - 1];
      const mid = (prev.x + x) / 2;
      return `C${mid} ${prev.y} ${mid} ${y} ${x} ${y}`;
    })
    .join("");
}

function drawSeries(
  layout: Layout,
  series: Series,
  project: (x: string | number, y: number) => Point,
  band: number,
  horizontal: boolean,
  bubbleMax: number,
  showLabels: boolean,
) {
  const { group, values, color, index } = series;
  if (!values.length) return;
  const points = values.map(({ x, y }) => project(x, y));
  const bases = values.map(({ x, base }) => project(x, base));
  const type = group.chartType;
  if (type.startsWith("bar")) {
    const stacked = isStacked(group);
    const count = stacked ? 1 : group.data.length;
    const width = (band * 0.74) / count;
    const offset = (stacked ? 0 : index) * width - band * 0.37;
    points.forEach(({ x, y }, i) => {
      const start = bases[i];
      const path = horizontal
        ? `M${start.x} ${y + offset}H${x}v${width}H${start.x}Z`
        : `M${x + offset} ${start.y}V${y}h${width}V${start.y}Z`;
      layout.marks.push({ path, fill: color });
      if (showLabels) {
        const center = offset + width / 2;
        const position = horizontal
          ? { x: (start.x + x) / 2, y: y + center }
          : { x: x + center, y: (start.y + y) / 2 };
        dataLabel(
          layout,
          position,
          values[i].y - values[i].base,
          "grouping" in group && group.grouping === "percentStacked",
        );
      }
    });
    return;
  }
  if (showLabels) {
    points.forEach(({ x, y }, i) => {
      const { y: value, base } = values[i];
      dataLabel(
        layout,
        { x, y: y - layout.font * 0.65 },
        value - base,
        "grouping" in group && group.grouping === "percentStacked",
      );
    });
  }
  if (type.startsWith("area")) {
    if (points.length === 1) layout.dots.push({ ...points[0], color, radius: layout.font * 0.3 });
    layout.marks.push({
      path: line(points) + line(bases.reverse()).replace("M", "L") + "Z",
      fill: color,
      opacity: isStacked(group) ? 1 : 0.8,
    });
    return;
  }
  if (group.chartType === "bubbleChart") {
    const scale = clamp((group.bubbleScale ?? 100) / 100, 0, 3);
    points.forEach((p, i) => {
      const ratio = Math.abs(values[i].size ?? 0) / bubbleMax;
      const radius =
        (group.sizeRepresents === "w" ? ratio : Math.sqrt(ratio)) * layout.font * 1.4 * scale;
      layout.dots.push({ ...p, color, radius });
    });
    return;
  }
  let markers = true;
  if (group.chartType === "scatterChart") {
    const style = group.style || "marker";
    if (/line|smooth/i.test(style))
      layout.marks.push({
        path: line(points, style.startsWith("smooth")),
        stroke: color,
        fill: "none",
      });
    markers = /marker/i.test(style);
  } else {
    layout.marks.push({ path: line(points), stroke: color, fill: "none" });
    markers = !!group.marker;
  }
  if (markers || points.length === 1)
    for (const p of points) layout.dots.push({ ...p, color, radius: layout.font * 0.3 });
}

export function chartLayout(chart: ChartElement, themeColors: string[]): Layout | null {
  const { width, height } = chart;
  const font = clamp(Math.min(width, height) / 20, 7, 14);
  const layout: Layout = {
    font,
    marks: [],
    dots: [],
    labels: [],
    grid: [],
    axes: [],
    legend: [],
    dataLabels: [],
  };
  const { series, categories, colorAt } = normalize(chart, themeColors);
  if (!series.some((item) => item.values.length)) return null;
  if (
    chart.chartType === "pieChart" ||
    chart.chartType === "pie3DChart" ||
    chart.chartType === "doughnutChart"
  ) {
    const items = chart.data[0].values.map(({ x }, i) => ({
      label: categories.get(x) ?? x,
      color: colorAt(i),
    }));
    pie(layout, chart, width, addLegend(layout, items, width, height), colorAt);
    return layout;
  }
  if (
    series.some(({ group }) => !/^(bar|line|area|scatter|bubble)(3D)?Chart$/.test(group.chartType))
  )
    return null;
  const horizontal = series.some(({ group }) => "barDir" in group && group.barDir === "bar");
  const axes = new Map<string, ReturnType<typeof niceAxis>>();
  for (const { axis } of series) {
    if (axes.has(axis)) continue;
    const related = series.filter((item) => item.axis === axis);
    const percent = related.every(
      ({ group }) => "grouping" in group && group.grouping === "percentStacked",
    );
    axes.set(
      axis,
      niceAxis(
        related.flatMap((item) => item.values.map(({ y }) => y)),
        percent,
      ),
    );
  }
  const left = font * (horizontal ? 5.5 : 3.4);
  const right = width - font * (axes.size > 1 ? 3.4 : 1.2);
  const top = font;
  const bottom = addLegend(layout, series, width, height) - font * 2;
  const w = right - left;
  const h = bottom - top;
  if (w <= 0 || h <= 0) return null;
  layout.axes.push(`M${left} ${top}V${bottom}H${right}`);
  let secondary = false;
  for (const axis of axes.values()) {
    for (const { value, text } of axis.ticks) {
      const ratio = axis.ratio(value);
      if (horizontal) {
        const x = left + w * ratio;
        if (!secondary) layout.grid.push(`M${x} ${top}V${bottom}`);
        layout.labels.push({
          x,
          y: secondary ? top - font * 0.5 : bottom + font,
          text,
          anchor: "middle",
        });
      } else {
        const y = bottom - h * ratio;
        if (!secondary) layout.grid.push(`M${left} ${y}H${right}`);
        layout.labels.push({
          x: secondary ? right + font * 0.4 : left - font * 0.4,
          y,
          text,
          anchor: secondary ? "start" : "end",
        });
      }
    }
    secondary = true;
  }

  const keys = [...categories.keys()].sort((a, b) => Number(a) - Number(b));
  const band = (horizontal ? h : w) / Math.max(1, keys.length);
  const positions = new Map<string, number>();
  const numeric: number[] = [];
  let bubbleMax = 0;
  for (const item of series)
    for (const { x, size } of item.values) {
      if (typeof x === "number") numeric.push(x);
      if (size) bubbleMax = Math.max(bubbleMax, Math.abs(size));
    }
  const xAxis = niceAxis(numeric);
  if (!keys.length)
    for (const tick of xAxis.ticks) {
      const x = left + w * xAxis.ratio(tick.value);
      layout.grid.push(`M${x} ${top}V${bottom}`);
      layout.labels.push({ x, y: bottom + font, text: tick.text, anchor: "middle" });
    }
  const maxLength = keys.reduce(
    (length, key) => Math.max(length, (categories.get(key) ?? key).length),
    0,
  );
  const spacing = horizontal ? 1.2 : Math.min(8, Math.max(3, maxLength * 0.6));
  const stride = Math.max(1, Math.ceil((font * spacing) / band));
  keys.forEach((key, i) => {
    const pos = (i + 0.5) / keys.length;
    positions.set(key, pos);
    const label = categories.get(key) ?? key;
    if (i % stride) return;
    const length = horizontal ? 10 : Math.max(3, Math.floor(((band * stride) / font) * 1.7));
    const text = label.length > length ? "…" + label.slice(1 - length) : label;
    if (horizontal)
      layout.labels.push({ x: left - font * 0.4, y: bottom - pos * h, text, anchor: "end" });
    else {
      const x = Math.min(left + pos * w, width - font * text.length * 0.3);
      layout.labels.push({ x, y: bottom + font, text, anchor: "middle" });
    }
  });
  for (const item of series) {
    const axis = axes.get(item.axis)!;
    function project(x: string | number, y: number) {
      const pos = typeof x === "number" ? xAxis.ratio(x) : (positions.get(x) ?? 0);
      const value = axis.ratio(y);
      if (horizontal) return { x: left + w * value, y: bottom - h * pos };
      return { x: left + w * pos, y: bottom - h * value };
    }
    drawSeries(layout, item, project, band, horizontal, bubbleMax || 1, !!chart.showDataLabels);
  }
  return layout;
}
