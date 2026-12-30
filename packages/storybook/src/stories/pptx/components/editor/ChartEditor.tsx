import type { ChartData, ChartElement, ChartPatch } from "@kit/pptx";
import { chartColor, getChartData, isEditableChartType } from "@kit/pptx";
import { Plus, Trash2, X } from "lucide-react";
import { Fragment } from "react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import type { EditorProps } from "./Toolbar.js";
import { toHexColor } from "./toolbar/color.js";

type Update = (patch: ChartPatch) => void;
type ChartProps = { chart: ChartElement; update: Update };

function Cell({
  label,
  value,
  commit,
  color = false,
}: {
  label: string;
  value: string | number;
  commit: (value: string) => void;
  color?: boolean;
}) {
  const numeric = typeof value === "number";
  return (
    <input
      key={value}
      className="field w-full px-1 tabular-nums"
      aria-label={label}
      type={numeric ? "number" : "text"}
      step={numeric ? "any" : undefined}
      defaultValue={value}
      pattern={color ? "#?[0-9a-fA-F]{6}" : undefined}
      title={color ? "请输入六位十六进制颜色值" : undefined}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Escape") event.currentTarget.value = String(value);
        if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
      }}
      onBlur={({ currentTarget: input }) => {
        const next = input.value.trim();
        if (!next || !input.validity.valid || (numeric && !Number.isFinite(input.valueAsNumber))) {
          input.value = String(value);
          return;
        }
        input.value = String(value);
        if (next !== String(value)) commit(next);
      }}
    />
  );
}

function ChartStyle({ chart, update }: ChartProps) {
  const horizontal = chart.chartType === "barChart" && chart.barDir === "bar";
  return (
    <>
      <label className="cluster justify-between">
        图表类型
        <select
          className="field w-32"
          value={horizontal ? "horizontal" : chart.chartType}
          onChange={({ target: { value } }) => {
            if (value === "horizontal") update({ chartType: "barChart", barDir: "bar" });
            else if (isEditableChartType(value)) update({ chartType: value, barDir: "col" });
          }}
        >
          <option value="barChart">柱状图</option>
          <option value="horizontal">条形图</option>
          <option value="lineChart">折线图</option>
          <option value="pieChart">饼图</option>
          <option value="doughnutChart">环形图</option>
          <option value="areaChart">面积图</option>
          <option value="scatterChart">散点图</option>
        </select>
      </label>
      {(chart.chartType === "barChart" || chart.chartType === "areaChart") && (
        <label className="cluster justify-between">
          分组方式
          <select
            className="field w-32"
            value={
              chart.grouping === "stacked" || chart.grouping === "percentStacked"
                ? chart.grouping
                : "clustered"
            }
            onChange={(event) => update({ grouping: event.target.value as ChartPatch["grouping"] })}
          >
            <option value="clustered">簇状</option>
            <option value="stacked">堆叠</option>
            <option value="percentStacked">百分比堆叠</option>
          </select>
        </label>
      )}
      {chart.chartType === "doughnutChart" && (
        <label className="cluster justify-between">
          内径比例（%）
          <span className="w-20">
            <Cell
              label="内径比例"
              value={parseFloat(chart.holeSize ?? "") || 50}
              commit={(v) => update({ holeSize: v })}
            />
          </span>
        </label>
      )}
      <div className="cluster justify-between">
        <label className="cluster">
          <input
            type="checkbox"
            checked={!!chart.showDataLabels}
            onChange={(e) => update({ showDataLabels: e.target.checked })}
          />
          显示数值
        </label>
        {chart.chartType === "lineChart" && (
          <label className="cluster">
            <input
              type="checkbox"
              checked={!!chart.marker}
              onChange={(e) => update({ marker: e.target.checked })}
            />
            显示标记
          </label>
        )}
      </div>
    </>
  );
}

function DataGrid({
  data: { categories, series },
  scatter,
  update,
}: {
  data: ChartData;
  scatter: boolean;
  update: Update;
}) {
  return (
    <div>
      <div className="max-h-64 overflow-auto">
        <table className="w-full text-left [&_td_input]:w-0 [&_td_input]:min-w-full [&_th_input]:w-0 [&_th_input]:flex-1">
          <thead className="sticky top-0 bg-card">
            <tr>
              {!scatter && <th className="min-w-16 font-medium text-secondary">类目</th>}
              {series.map(({ name }, col) => (
                <th key={col} colSpan={scatter ? 2 : 1} className="min-w-16 font-normal">
                  <div className="flex items-center">
                    <Cell
                      label={`系列 ${col + 1} 名称`}
                      value={name}
                      commit={(name) => update({ edit: { type: "series", index: col, name } })}
                    />
                    <ToolbarButton
                      className="min-w-5 px-0"
                      label={`删除系列 ${col + 1}`}
                      icon={X}
                      disabled={series.length <= 1}
                      onClick={() => update({ edit: { type: "deleteSeries", index: col } })}
                    />
                  </div>
                </th>
              ))}
              <th aria-label="操作" />
            </tr>
            {scatter && (
              <tr>
                {series.map((_, i) => (
                  <Fragment key={i}>
                    <th>横坐标</th>
                    <th>纵坐标</th>
                  </Fragment>
                ))}
              </tr>
            )}
          </thead>
          <tbody>
            {categories.map((category, row) => (
              <tr key={row}>
                {!scatter && (
                  <td>
                    <Cell
                      label={`类目 ${row + 1}`}
                      value={category}
                      commit={(name) => update({ edit: { type: "category", index: row, name } })}
                    />
                  </td>
                )}
                {series.map(({ values, xValues }, col) => {
                  const label = `系列 ${col + 1} 第 ${row + 1} 行`;
                  return (
                    <Fragment key={col}>
                      {scatter && (
                        <td className="min-w-20">
                          <Cell
                            label={label + "横坐标"}
                            value={xValues?.[row] ?? row + 1}
                            commit={(v) =>
                              update({
                                edit: { type: "cell", row, col, axis: "x", value: Number(v) },
                              })
                            }
                          />
                        </td>
                      )}
                      <td className="min-w-16">
                        <Cell
                          label={label + "数值"}
                          value={values[row] ?? 0}
                          commit={(v) =>
                            update({ edit: { type: "cell", row, col, value: Number(v) } })
                          }
                        />
                      </td>
                    </Fragment>
                  );
                })}
                <td>
                  <ToolbarButton
                    label={`删除第 ${row + 1} 行`}
                    icon={Trash2}
                    className="min-w-6 px-1"
                    disabled={categories.length <= 1}
                    onClick={() => update({ edit: { type: "deleteRow", index: row } })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="cluster justify-between">
        <ToolbarButton
          label="添加行"
          icon={Plus}
          disabled={!series.length}
          onClick={() => update({ edit: { type: "addRow" } })}
        >
          添加行
        </ToolbarButton>
        <ToolbarButton
          label="添加系列"
          icon={Plus}
          onClick={() => update({ edit: { type: "addSeries" } })}
        >
          添加系列
        </ToolbarButton>
      </div>
    </div>
  );
}

function Palette({
  chart,
  update,
  labels,
  theme,
}: ChartProps & { labels: string[]; theme: string[] }) {
  return (
    <div className="grid max-h-40 gap-1 overflow-y-auto">
      {labels.map((label, index) => {
        const value = toHexColor(chartColor(chart.colors, theme, index));
        function change(color: string) {
          const colors = Array.from(
            { length: Math.max(chart.colors.length, labels.length) },
            (_, i) => chartColor(chart.colors, theme, i),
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
  const update: Update = (patch) => editor.updateChart(chart.uid, patch);
  const slices = chart.chartType === "pieChart" || chart.chartType === "doughnutChart";
  return (
    <section className="p-4">
      <h2 className="caption">图表数据与样式</h2>
      {data ? (
        <fieldset
          disabled={chart.locked}
          className="grid min-w-0 grid-cols-1 gap-3 text-xs text-foreground disabled:opacity-60"
        >
          <ChartStyle chart={chart} update={update} />
          {chart.chartType === "pieChart" && data.series.length > 1 && (
            <p className="text-secondary">饼图仅显示第一个系列，其余数据会保留。</p>
          )}
          {chart.chartType === "scatterChart" &&
            data.series.some(
              ({ xValues }) =>
                xValues?.length !== data.series[0]?.xValues?.length ||
                xValues?.some((x, i) => x !== data.series[0]?.xValues?.[i]),
            ) && <p className="text-secondary">导出时各系列将共用第一个系列的横坐标。</p>}
          <DataGrid data={data} scatter={chart.chartType === "scatterChart"} update={update} />
          <Palette
            chart={chart}
            update={update}
            theme={editor.presentation.themeColors}
            labels={slices ? data.categories : data.series.map(({ name }) => name)}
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
