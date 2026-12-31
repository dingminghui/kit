import type { ChartElement, ChartPatch } from "@kit/pptx";
import { chartColor, getChartData } from "@kit/pptx";
import { Cell } from "./chart/Cell.js";
import { ChartStyle } from "./chart/ChartStyle.js";
import { DataGrid } from "./chart/DataGrid.js";
import type { EditorProps } from "./Toolbar.js";
import { toHexColor } from "./toolbar/color.js";

type Update = (patch: ChartPatch) => void;

function Palette({
  palette,
  update,
  labels,
  theme,
}: {
  palette: string[];
  update: Update;
  labels: string[];
  theme: string[];
}) {
  return (
    <div className="grid max-h-40 gap-1 overflow-y-auto">
      {labels.map((label, index) => {
        const value = toHexColor(chartColor(palette, theme, index));
        function change(color: string) {
          const colors = Array.from({ length: Math.max(palette.length, labels.length) }, (_, i) =>
            chartColor(palette, theme, i),
          );
          colors[index] = color.startsWith("#") ? color : "#" + color;
          update({ colors });
        }
        return (
          <div className="cluster" key={index}>
            <span className="min-w-0 flex-1 truncate" title={label}>
              {label}
            </span>
            <input
              type="color"
              className="size-7 cursor-pointer"
              aria-label={label + "配色"}
              value={value}
              onChange={(e) => change(e.target.value)}
            />
            <div className="w-20">
              <Cell label={label + "颜色值"} color value={value} commit={change} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ChartEditor({
  chart,
  editor,
}: EditorProps & { chart: ChartElement & { uid: string; locked?: boolean } }) {
  const data = getChartData(chart);
  const combo = chart.chartType === "comboChart" ? chart : undefined;
  const update: Update = (patch) => editor.updateChart(chart.uid, patch);
  const slices = chart.chartType === "pieChart" || chart.chartType === "doughnutChart";
  const labels =
    combo?.groups.flatMap((group) => group.data.map((item) => item.key)) ??
    data?.series.map((item) => item.name) ??
    [];
  const palette = chart.colors.slice();
  if (combo) {
    let offset = 0;
    for (const group of combo.groups) {
      group.data.forEach((_, index) => {
        if (group.colors[index]) palette[offset + index] = group.colors[index];
      });
      offset += group.data.length;
    }
  }
  return (
    <section className="p-4">
      <h2 className="caption">图表数据与样式</h2>
      {data || combo ? (
        <fieldset
          disabled={chart.locked}
          className="grid min-w-0 grid-cols-1 gap-2 text-xs text-foreground disabled:opacity-60"
        >
          <ChartStyle chart={chart} update={update} slices={slices} />
          {chart.chartType === "pieChart" && data && data.series.length > 1 && (
            <p className="text-secondary">饼图仅显示第一个系列，其余数据会保留。</p>
          )}
          {data && <DataGrid data={data} chartType={chart.chartType} update={update} />}
          <Palette
            palette={palette}
            update={update}
            theme={editor.presentation.themeColors}
            labels={slices && data ? data.categories : labels}
          />
        </fieldset>
      ) : (
        <p className="text-xs text-secondary">
          此导入图表包含暂不支持编辑的结构，仅供预览。可调整位置和尺寸。
        </p>
      )}
    </section>
  );
}
