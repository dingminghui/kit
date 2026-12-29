import type { Chart } from "pptxtojson";
import { chartLayout } from "../../utils/chart.js";

export function PptxChartElement({
  element,
  themeColors,
}: {
  element: Chart;
  themeColors: string[];
}) {
  const layout = chartLayout(element, themeColors);
  if (!layout)
    return (
      <div className="grid size-full place-items-center border border-border bg-muted text-xs text-muted-foreground">
        暂不支持此图表
      </div>
    );
  const { font, labels, grid, axes, marks, dots, legend } = layout;
  return (
    <svg
      role="img"
      aria-label={`图表，${legend.map((item) => item.label).join("、")}`}
      className="size-full"
      viewBox={`0 0 ${element.width} ${element.height}`}
      fontSize={font}
      fill="currentColor"
    >
      <path d={grid.join("")} stroke="currentColor" strokeOpacity="0.15" fill="none" />
      <path d={axes.join("")} stroke="currentColor" strokeOpacity="0.5" fill="none" />
      {labels.map(({ x, y, text, anchor }, i) => (
        <text key={i} x={x} y={y} dominantBaseline="middle" textAnchor={anchor}>
          {text}
        </text>
      ))}
      {marks.map(({ path, fill, stroke, opacity }, i) => (
        <path
          key={i}
          d={path}
          fill={fill}
          stroke={stroke}
          strokeWidth={font * 0.2}
          opacity={opacity}
        />
      ))}
      {dots.map(({ x, y, radius, color }, i) => (
        <circle key={i} cx={x} cy={y} r={radius} fill={color} opacity="0.85" />
      ))}
      {legend.map(({ x, y, color, label }, i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <rect y={-font * 0.4} width={font * 0.8} height={font * 0.8} fill={color} />
          <text x={font * 1.1} dominantBaseline="middle">
            {label}
          </text>
        </g>
      ))}
    </svg>
  );
}
