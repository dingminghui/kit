import type { ChartElement, ChartPatch } from "@kit/pptx";
import { isEditableChartType } from "@kit/pptx";
import { toHexColor } from "../toolbar/color.js";
import { Cell } from "./Cell.js";

type ChartProps = { chart: ChartElement; update: (patch: ChartPatch) => void };

function Toggle({
  label,
  checked,
  change,
}: {
  label: string;
  checked?: boolean;
  change: (checked: boolean) => void;
}) {
  return (
    <label className="cluster h-7">
      <input
        type="checkbox"
        checked={checked ?? false}
        onChange={(e) => change(e.target.checked)}
      />
      {label}
    </label>
  );
}

function Choice<T extends string>({
  label,
  value,
  options,
  change,
  disabled,
}: {
  label: string;
  value: string;
  options: [T, string][];
  change: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <label className="cluster justify-between">
      <span className="truncate" title={label}>
        {label}
      </span>
      <select
        className="field w-32 shrink-0"
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          const option = options.find(([key]) => key === e.target.value);
          if (option) change(option[0]);
        }}
      >
        {!options.some(([key]) => key === value) && <option value={value}>{value}</option>}
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function ComboAxes({
  chart,
  update,
}: {
  chart: Extract<ChartElement, { chartType: "comboChart" }>;
  update: ChartProps["update"];
}) {
  const primary = chart.primaryAxisId ?? chart.groups[0]?.axisIds.at(-1) ?? "2";
  const axes = chart.groups.map((group) => {
    const id = group.axisIds.at(-1);
    return id && id !== primary ? "secondary" : "primary";
  });
  return (
    <>
      <div className="font-medium text-secondary">组合图</div>
      {chart.groups.map((group, index) => (
        <Choice
          key={index}
          label={`图组 ${index + 1} ${group.data.map((item) => item.key).join("、")}`}
          value={axes[index]}
          options={[
            ["primary", "主轴"],
            ["secondary", "次轴"],
          ]}
          change={(axis) =>
            update({ groupAxes: axes.map((current, i) => (i === index ? axis : current)) })
          }
        />
      ))}
    </>
  );
}

function TypeOptions({ chart, update }: ChartProps) {
  if (chart.chartType === "comboChart") return <ComboAxes chart={chart} update={update} />;
  const horizontal = chart.chartType === "barChart" && chart.barDir === "bar";
  return (
    <>
      <Choice
        label="图表类型"
        value={horizontal ? "horizontal" : chart.chartType}
        options={[
          ["barChart", "柱状图"],
          ["horizontal", "条形图"],
          ["lineChart", "折线图"],
          ["pieChart", "饼图"],
          ["doughnutChart", "环形图"],
          ["areaChart", "面积图"],
          ["scatterChart", "散点图"],
          ["bubbleChart", "气泡图"],
        ]}
        change={(value) => {
          if (value === "horizontal") update({ chartType: "barChart", barDir: "bar" });
          else if (isEditableChartType(value)) update({ chartType: value, barDir: "col" });
        }}
      />
      {(chart.chartType === "barChart" || chart.chartType === "areaChart") && (
        <Choice
          label="分组方式"
          value={
            chart.grouping === "stacked" || chart.grouping === "percentStacked"
              ? chart.grouping
              : "clustered"
          }
          options={[
            ["clustered", "簇状"],
            ["stacked", "堆叠"],
            ["percentStacked", "百分比堆叠"],
          ]}
          change={(grouping) => update({ grouping })}
        />
      )}
      {chart.chartType === "doughnutChart" && (
        <label className="cluster justify-between">
          内径比例（%）
          <span className="w-20">
            <Cell
              label="内径比例"
              value={parseFloat(chart.holeSize ?? "") || 50}
              commit={(holeSize) => update({ holeSize })}
            />
          </span>
        </label>
      )}
      {chart.chartType === "lineChart" && (
        <div className="grid grid-cols-2">
          <Toggle label="平滑曲线" checked={chart.smooth} change={(smooth) => update({ smooth })} />
          <Toggle label="显示标记" checked={chart.marker} change={(marker) => update({ marker })} />
        </div>
      )}
      {chart.chartType === "scatterChart" && (
        <Choice
          label="散点样式"
          value={chart.style ?? "marker"}
          options={[
            ["marker", "纯散点"],
            ["lineMarker", "折线散点"],
            ["smoothMarker", "平滑散点"],
            ["line", "折线"],
            ["smooth", "平滑线"],
          ]}
          change={(scatterStyle) => update({ scatterStyle })}
        />
      )}
      {chart.chartType === "bubbleChart" && (
        <>
          <label className="cluster justify-between">
            气泡缩放比例（%）
            <span className="w-20">
              <Cell
                label="气泡缩放比例"
                value={chart.bubbleScale ?? 100}
                min={0}
                max={300}
                step={1}
                commit={(v) => update({ bubbleScale: Number(v) })}
              />
            </span>
          </label>
          <Choice
            label="尺寸依据"
            value={chart.sizeRepresents ?? "area"}
            options={[
              ["area", "面积"],
              ["w", "宽度"],
            ]}
            change={(sizeRepresents) => update({ sizeRepresents })}
          />
          <Toggle
            label="显示负气泡"
            checked={chart.showNegBubbles}
            change={(showNegBubbles) => update({ showNegBubbles })}
          />
        </>
      )}
    </>
  );
}

export function ChartStyle({ chart, update, slices }: ChartProps & { slices: boolean }) {
  return (
    <>
      <TypeOptions chart={chart} update={update} />
      <label className="cluster justify-between">
        图表标题
        <span className="w-40">
          <Cell
            label="图表标题"
            value={chart.title ?? ""}
            allowEmpty
            commit={(title) => update({ title })}
          />
        </span>
      </label>
      <div className="grid grid-cols-2 border-t border-border pt-1">
        <Toggle
          label="显示图例"
          checked={chart.showLegend ?? true}
          change={(showLegend) => update({ showLegend })}
        />
        {!slices && (
          <Toggle
            label="显示网格线"
            checked={chart.showGridlines ?? true}
            change={(showGridlines) => update({ showGridlines })}
          />
        )}
      </div>
      <Choice
        label="图例位置"
        value={chart.legendPos ?? "b"}
        disabled={chart.showLegend === false}
        options={[
          ["b", "底部"],
          ["t", "顶部"],
          ["l", "左侧"],
          ["r", "右侧"],
          ["tr", "右上"],
        ]}
        change={(legendPos) => update({ legendPos })}
      />
      {!slices && (
        <Choice
          label="纵轴数字格式"
          value={chart.axisNumFmtY ?? "General"}
          options={[
            ["General", "自动"],
            ["0", "整数"],
            ["#,##0", "千分位"],
            ["0.00", "两位小数"],
            ["0%", "百分比"],
          ]}
          change={(axisNumFmtY) => update({ axisNumFmtY })}
        />
      )}
      <div className="grid grid-cols-2 border-t border-border pt-1">
        <Toggle
          label="显示数值"
          checked={chart.showDataLabels}
          change={(showDataLabels) => update({ showDataLabels })}
        />
        <Toggle
          label="显示类目名"
          checked={chart.showCatName}
          change={(showCatName) => update({ showCatName })}
        />
        {slices && (
          <Toggle
            label="显示百分比"
            checked={chart.showPercent}
            change={(showPercent) => update({ showPercent })}
          />
        )}
      </div>
      <Choice
        label="标签位置"
        value={chart.dataLabelPosition ?? ""}
        options={[
          ["", "默认"],
          ["ctr", "居中"],
          ["inEnd", "内侧顶端"],
          ["outEnd", "外侧顶端"],
          ["bestFit", "最佳适配"],
        ]}
        change={(position) => update({ dataLabelPosition: position || undefined })}
      />
      <label className="cluster justify-between">
        标签颜色
        <input
          type="color"
          className="h-7 w-12 cursor-pointer"
          value={toHexColor(chart.dataLabelColor)}
          onChange={(e) => update({ dataLabelColor: e.target.value })}
        />
      </label>
    </>
  );
}
