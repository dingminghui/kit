import type { Column, Row, Workbook } from "../types.js";

function decode(buffer: ArrayBuffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("gb18030").decode(buffer);
  }
}

function delimiter(text: string) {
  const candidates = [",", ";", "\t"].map((separator) => ({
    separator,
    count: 0,
    records: 0,
    total: 0,
  }));
  let quoted = false;
  let lines = 0;
  function finishRecord() {
    for (const candidate of candidates) {
      if (candidate.count) candidate.records++;
      candidate.total += candidate.count;
      candidate.count = 0;
    }
  }
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    if (quoted) continue;
    if (ch === "\n" || ch === "\r") {
      finishRecord();
      if (++lines === 20) break;
      continue;
    }
    for (const candidate of candidates) if (candidate.separator === ch) candidate.count++;
  }
  finishRecord();
  // 优先选取在更多记录中出现的分隔符，降低小数逗号对分号文件的干扰。
  return candidates.sort((a, b) => b.records - a.records || b.total - a.total)[0].separator;
}

function* records(text: string, separator: string) {
  let quoted = false;
  let record: string[] = [];
  let field = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' && (quoted || !field)) {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (quoted) {
      field += ch;
    } else if (ch === separator) {
      record.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      record.push(field);
      yield record;
      record = [];
      field = "";
    } else field += ch;
  }
  if (quoted) throw new Error("CSV 文件中的引号未闭合");
  if (record.length || field || text.endsWith('"')) yield [...record, field];
}

export function parseCsv(buffer: ArrayBuffer): Workbook {
  const text = decode(buffer);
  const rows: Row[] = [];
  const columns: Column[] = [];
  for (const record of records(text, delimiter(text))) {
    const row: Row = { number: rows.length + 1, height: 28, cells: new Map() };
    record.forEach((value, col) => {
      const column = (columns[col] ??= { number: col + 1, width: 88 });
      const lines = value.split(/\r\n?|\n/);
      for (const line of lines)
        column.width = Math.max(
          column.width,
          Math.min(400, 20 + line.replace(/[\u0100-\uffff]/g, "xx").length * 8),
        );
      row.height = Math.max(row.height, Math.min(240, lines.length * 20 + 8));
      if (value) row.cells.set(col, { row: rows.length, col, rowSpan: 1, colSpan: 1, text: value });
    });
    rows.push(row);
  }
  if (!rows.length) throw new Error("CSV 文件为空");
  return {
    format: "csv",
    sheets: [{ name: "CSV", rows, columns, images: [], frozenRows: 0, frozenColumns: 0 }],
    revoke() {},
  };
}
