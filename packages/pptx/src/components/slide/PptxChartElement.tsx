import { BarChart, LineChart, PieChart, ScatterChart } from "echarts/charts";
import { GridComponent, LegendComponent, TooltipComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { SVGRenderer } from "echarts/renderers";
import { useEffect, useMemo, useRef } from "react";
import type { ChartElement } from "../../utils/chartEdit.js";
import { buildChartOption } from "../../utils/chartOption.js";

echarts.use([
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  SVGRenderer,
]);

function chartAriaLabel(element: ChartElement) {
  if (element.chartType === "comboChart") return "组合图表";
  const names = element.data.map((item) => item.key).filter(Boolean);
  return names.length ? `图表，${names.join("、")}` : "图表";
}

export function PptxChartElement({
  element,
  themeColors,
}: {
  element: ChartElement;
  themeColors: string[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);
  const option = useMemo(() => buildChartOption(element, themeColors), [element, themeColors]);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || !option) {
      instanceRef.current?.dispose();
      instanceRef.current = null;
      return;
    }
    const chart =
      instanceRef.current ??
      echarts.init(node, undefined, {
        renderer: "svg",
        width: Math.max(1, Math.round(element.width)),
        height: Math.max(1, Math.round(element.height)),
      });
    instanceRef.current = chart;
    chart.setOption(option, true);
    chart.resize({
      width: Math.max(1, Math.round(element.width)),
      height: Math.max(1, Math.round(element.height)),
    });
  }, [option, element.width, element.height]);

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
