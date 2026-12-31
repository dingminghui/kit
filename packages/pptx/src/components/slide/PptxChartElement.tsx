import { BarChart, LineChart, PieChart, ScatterChart } from "echarts/charts";
import {
  GridComponent,
  LegendComponent,
  TitleComponent,
  TooltipComponent,
} from "echarts/components";
import * as echarts from "echarts/core";
import { SVGRenderer } from "echarts/renderers";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ChartElement } from "../../utils/chartEdit.js";
import { buildChartOption } from "../../utils/chartOption.js";

echarts.use([
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  GridComponent,
  LegendComponent,
  TitleComponent,
  TooltipComponent,
  SVGRenderer,
]);

function chartAriaLabel(element: ChartElement) {
  if (element.title?.trim()) return "图表，" + element.title;
  if (element.chartType === "comboChart") return "组合图表";
  const names = element.data.map((item) => item.key).filter(Boolean);
  return names.length ? `图表，${names.join("、")}` : "图表";
}

function sameChartContent(previous: ChartElement, next: ChartElement) {
  if (previous === next) return true;
  const keys = new Set([...Object.keys(previous), ...Object.keys(next)]);
  for (const key of keys) {
    if (key === "width" || key === "height" || key === "left" || key === "top") continue;
    if (Reflect.get(previous, key) !== Reflect.get(next, key)) return false;
  }
  return true;
}

export function PptxChartElement({
  element,
  themeColors,
  fontFamily,
}: {
  element: ChartElement;
  themeColors: string[];
  fontFamily?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);
  // 拖拽会持续生成新元素，只有内容变动才按当前尺寸重新计算排版。
  const [content, setContent] = useState(element);
  if (!sameChartContent(content, element)) setContent(element);
  const option = useMemo(
    () => buildChartOption(content, themeColors, fontFamily),
    [content, themeColors, fontFamily],
  );
  const width = Math.max(1, Math.round(element.width));
  const height = Math.max(1, Math.round(element.height));
  const supported = !!option;

  useEffect(() => {
    const node = containerRef.current;
    if (!node || !supported) {
      instanceRef.current?.dispose();
      instanceRef.current = null;
      return;
    }
    if (instanceRef.current) instanceRef.current.resize({ width, height });
    else instanceRef.current = echarts.init(node, undefined, { renderer: "svg", width, height });
  }, [supported, width, height]);

  useEffect(() => {
    if (option) instanceRef.current?.setOption(option, true);
  }, [option]);

  useEffect(() => {
    return () => {
      instanceRef.current?.dispose();
      instanceRef.current = null;
    };
  }, []);

  if (!option) {
    return <div data-pptx-unsupported="chart" role="img" aria-label="暂不支持此图表" />;
  }

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={chartAriaLabel(element)}
      style={{ width: "100%", height: "100%" }}
    />
  );
}
