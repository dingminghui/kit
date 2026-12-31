import type { ChartData, ChartElement, ChartPatch } from "@kit/pptx";
import { transposeChartData } from "@kit/pptx";
import { ArrowLeftRight, Plus, Trash2, X } from "lucide-react";
import { ToolbarButton } from "../../../../../components/ui/ToolbarButton.js";
import { Cell } from "./Cell.js";

const axisLabels = { x: "横坐标", y: "纵坐标", size: "大小" };

function getAxes(type: ChartElement["chartType"]): (keyof typeof axisLabels)[] {
  if (type === "bubbleChart") return ["x", "y", "size"];
  if (type === "scatterChart") return ["x", "y"];
  return ["y"];
}

export function DataGrid({
  data,
  chartType,
  update,
}: {
  data: ChartData;
  chartType: ChartElement["chartType"];
  update: (patch: ChartPatch) => void;
}) {
  const { categories, series } = data;
  const axes = getAxes(chartType);
  const categoryChart = axes.length === 1;
  return (
    <div className="min-w-0">
      <div className="max-h-64 overflow-auto">
        <table className="w-full text-left [&_td_input]:w-0 [&_td_input]:min-w-full [&_th_input]:w-0 [&_th_input]:flex-1">
          <thead className="sticky top-0 bg-card">
            <tr>
              {categoryChart && <th className="min-w-16 font-medium text-secondary">类目</th>}
              {series.map(({ name }, col) => (
                <th key={col} colSpan={axes.length} className="min-w-16 font-normal">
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
            {!categoryChart && (
              <tr>
                {series.map((_, i) =>
                  axes.map((axis) => (
                    <th key={axis + i} className="font-medium text-secondary">
                      {axisLabels[axis]}
                    </th>
                  )),
                )}
              </tr>
            )}
          </thead>
          <tbody>
            {categories.map((category, row) => (
              <tr key={row}>
                {categoryChart && (
                  <td>
                    <Cell
                      label={`类目 ${row + 1}`}
                      value={category}
                      commit={(name) => update({ edit: { type: "category", index: row, name } })}
                    />
                  </td>
                )}
                {series.map(({ values, xValues, sizes }, col) => {
                  const point = {
                    x: xValues?.[row] ?? row + 1,
                    y: values[row] ?? 0,
                    size: sizes?.[row] ?? 1,
                  };
                  return axes.map((axis) => (
                    <td key={axis + col} className="min-w-16">
                      <Cell
                        label={
                          `系列 ${col + 1} 第 ${row + 1} 行` +
                          (categoryChart ? "数值" : axisLabels[axis])
                        }
                        value={point[axis]}
                        commit={(v) =>
                          update({ edit: { type: "cell", row, col, axis, value: Number(v) } })
                        }
                      />
                    </td>
                  ));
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
      <div className="cluster flex-wrap justify-between [&_button]:gap-1 [&_button]:px-1">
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
        {categoryChart && (
          <ToolbarButton
            label="行列转置"
            icon={ArrowLeftRight}
            disabled={!series.length || !categories.length}
            onClick={() => update(transposeChartData(data))}
          >
            行列转置
          </ToolbarButton>
        )}
      </div>
    </div>
  );
}
