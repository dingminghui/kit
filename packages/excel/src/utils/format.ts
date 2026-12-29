import SSF from "ssf";

export function columnLabel(number: number) {
  let label = "";
  while (number > 0) {
    number--;
    label = String.fromCharCode(65 + (number % 26)) + label;
    number = Math.floor(number / 26);
  }
  return label;
}

export function formatValue(value: unknown, numFmt?: string, date1904 = false) {
  if (value == null) return "";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (typeof value === "object" && "error" in value) return String(value.error);
  if (typeof value !== "number" && !(value instanceof Date)) return String(value);
  // ExcelJS 以 UTC 存储日期，转回序列号可避免本地时区改变显示的日期。
  const epoch = date1904 ? 24107 : 25569;
  const serial = value instanceof Date ? value.getTime() / 86400000 + epoch : value;
  let format = numFmt || "General";
  // ExcelJS 4.4 将内置格式 22 的小时标记写成了字面量。
  if (format === 'm/d/yy "h":mm') format = "m/d/yy h:mm";
  if (value instanceof Date && format === "General") format = "yyyy-mm-dd";
  try {
    return SSF.format(format, serial, { date1904 });
  } catch {
    return value instanceof Date ? value.toISOString() : String(value);
  }
}
