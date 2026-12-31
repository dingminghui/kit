import type { ChartElement } from "./chartEdit.js";

export function formatChartNumber(value: number, code?: string, stackedPercent = false) {
  if (!Number.isFinite(value)) return "";
  const pattern = code
    ?.split(";")[0]
    .replace(/"([^"]*)"/g, "$1")
    .replace(/\\(.)/g, "$1")
    .replace(/\[\$([^\]-]+)[^\]]*\]/g, "$1");
  const match = pattern?.match(/^([^0#]*)([0#,]+)(?:\.([0#]+))?(%?)([^0#]*)$/);
  if (!match) return Number(value.toPrecision(4)).toString() + (stackedPercent ? "%" : "");
  const [, prefix, integer, decimal = "", percent, suffix] = match;
  const numeric = percent && !stackedPercent ? value * 100 : value;
  const digits = Math.min(decimal.length, 20);
  let formatted = Math.abs(numeric).toFixed(digits);
  const optional = decimal.match(/#+$/)?.[0].length ?? 0;
  if (optional && digits)
    formatted = formatted
      .replace(new RegExp(`0{1,${Math.min(optional, digits)}}$`), "")
      .replace(/\.$/, "");
  const [whole, fraction] = formatted.split(".");
  const grouped = integer.includes(",") ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : whole;
  return (
    (numeric < 0 ? "-" : "") +
    prefix +
    grouped +
    (fraction ? "." + fraction : "") +
    percent +
    suffix
  );
}

export function labelPosition(
  chart: ChartElement,
  horizontal: boolean,
  fallback: "inside" | "right" | "top",
) {
  switch (chart.dataLabelPosition) {
    case "ctr":
      return "inside";
    case "inEnd":
      return horizontal ? "insideRight" : "insideTop";
    case "outEnd":
    case "t":
      return "top";
    case "b":
      return "bottom";
    case "l":
      return "left";
    case "r":
      return "right";
    default:
      return fallback;
  }
}

export function labelText(
  chart: ChartElement,
  series: string,
  category: string,
  value: string,
  percent = "",
) {
  const names: string[] = [];
  if (chart.showSerName && series) names.push(series);
  if (chart.showCatName && category) names.push(category);
  const parts = [names.join("、")];
  if (chart.showDataLabels) parts.push(value);
  const text = parts.filter(Boolean).join(": ");
  if (!chart.showPercent || !percent) return text;
  return text ? `${text} (${percent})` : percent;
}
