import assert from "node:assert/strict";
import { test } from "node:test";
import { createEditorRuntime } from "../../src/editor/runtime.js";
import type { PptxPresentation } from "../../src/types.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { blankSlide } from "../../src/utils/insert.js";
import { parsePptx, releasePptxResources } from "../../src/utils/parse.js";
import {
  createTable,
  deleteTableCol,
  deleteTableRow,
  insertTableCol,
  insertTableRow,
  mergeTableCells,
  resizeTableTrack,
  splitTableCell,
  updateTableCell,
} from "../../src/utils/table.js";
import { getTableCellRect, hitTableCell, nextTableCell } from "../../src/utils/tableGeometry.js";

const size = { width: 960, height: 540 };

function createDeck(): PptxPresentation {
  return { size, slides: [blankSlide()], slideTexts: [""], themeColors: [], usedFonts: [] };
}

test("表格行列增删保持列宽总和守恒，并正确维护合并单元格标记", () => {
  let table = createTable(size, 3, 3);
  const initialWidth = table.width;

  table = mergeTableCells(table, { startRow: 0, startCol: 0, endRow: 1, endCol: 1 });
  assert.equal(table.data[0][0].rowSpan, 2);
  assert.equal(table.data[0][0].colSpan, 2);
  assert.equal(table.data[0][1].hMerge, 1);
  assert.equal(table.data[1][0].vMerge, 1);

  // 在纵向合并中间插入一行，rowSpan 应递增为 3
  table = insertTableRow(table, 1);
  assert.equal(table.data.length, 4);
  assert.equal(table.data[0][0].rowSpan, 3);
  assert.equal(table.data[1][0].vMerge, 1);

  // 在横向合并中间插入一列，colSpan 递增且总宽守恒
  table = insertTableCol(table, 1);
  assert.equal(table.data[0].length, 4);
  assert.equal(table.data[0][0].colSpan, 3);
  assert.ok(Math.abs(table.width - initialWidth) < 1e-6);

  // 删除合并主格所在第 0 行，主格应下移并缩减 rowSpan
  table = deleteTableRow(table, 0);
  assert.equal(table.data.length, 3);
  assert.equal(table.data[0][0].vMerge, undefined);
  assert.equal(table.data[0][0].rowSpan, 2);

  // 删除第 1 列，总宽依旧守恒
  table = deleteTableCol(table, 1);
  assert.equal(table.data[0].length, 3);
  assert.ok(Math.abs(table.width - initialWidth) < 1e-6);

  // 拆分单元格
  table = splitTableCell(table, 0, 0);
  assert.equal(table.data[0][0].rowSpan, 1);
  assert.equal(table.data[0][0].colSpan, 1);
  assert.equal(table.data[1][0].vMerge, undefined);
});

test("表格几何命中、列宽拖拽与 Tab 跳格正确跳过被合并的从属格", () => {
  let table = createTable(size, 2, 3);
  table = mergeTableCells(table, { startRow: 0, startCol: 0, endRow: 0, endCol: 1 });
  const rect = getTableCellRect(table, 0, 1);
  assert.ok(rect);
  assert.ok(Math.abs(rect.width - (table.colWidths[0] + table.colWidths[1])) < 1e-4);

  const hit = hitTableCell(table, {
    x: table.left + table.colWidths[0] + 10,
    y: table.top + 10,
  });
  assert.deepEqual(hit, { row: 0, col: 0 });

  assert.deepEqual(nextTableCell(table, 0, 0, 1), { row: 0, col: 2 });
  assert.deepEqual(nextTableCell(table, 0, 2, -1), { row: 0, col: 0 });

  const resized = resizeTableTrack(table, "col", 0, 200);
  assert.equal(resized.colWidths[0], 200);
  assert.ok(resized.width > table.width);

  const updated = updateTableCell(resized, 0, 1, { text: "<p>已更新</p>", fillColor: "#fef08a" });
  assert.equal(updated.data[0][0].text, "<p>已更新</p>");
  assert.equal(updated.data[0][0].fillColor, "#fef08a");
});

test("表格编辑器命令支持撤销重做与导出往返", async () => {
  const runtime = createEditorRuntime({ initialPresentation: createDeck() });
  try {
    runtime.commands.insertTable(2, 2);
    const table = runtime.read().activeSlide?.elements[0];
    assert.ok(table && table.type === "table");

    runtime.commands.updateTableCell(table.uid, 0, 0, { text: "<p>项目</p>" });
    runtime.commands.updateTableCell(table.uid, 1, 1, { text: "<p>数值</p>" });
    assert.match(runtime.read().presentation.slideTexts[0], /项目/);
    assert.match(runtime.read().presentation.slideTexts[0], /数值/);

    runtime.commands.undo();
    assert.doesNotMatch(runtime.read().presentation.slideTexts[0], /数值/);
    runtime.commands.redo();
    assert.match(runtime.read().presentation.slideTexts[0], /数值/);

    const exported = await exportPptx(runtime.read().presentation);
    const reparsed = await parsePptx(exported.buffer);
    try {
      assert.match(reparsed.slideTexts[0], /项目/);
      assert.match(reparsed.slideTexts[0], /数值/);
    } finally {
      releasePptxResources(reparsed);
    }
  } finally {
    runtime.dispose();
  }
});

test("表格外框连续缩放按初始行高列宽同比更新，单轴缩放和撤销不影响另一轴", () => {
  const runtime = createEditorRuntime({ initialPresentation: createDeck() });
  try {
    const { insertTable, resizeTableTrack, previewGeometry, commitTransform, undo, redo } =
      runtime.commands;
    insertTable(2, 3);
    const read = () => {
      const table = runtime.read().activeSlide?.elements[0];
      assert.ok(table?.type === "table");
      return table;
    };
    const uid = read().uid;
    resizeTableTrack(uid, "col", 0, 121);
    resizeTableTrack(uid, "row", 1, 77);
    const initial = read();
    previewGeometry([{ uid, width: initial.width * 2 }]);
    assert.deepEqual(
      read().colWidths,
      initial.colWidths.map((w) => w * 2),
    );
    assert.deepEqual(read().rowHeights, initial.rowHeights);
    previewGeometry([{ uid, width: initial.width / 2, height: initial.height * 2 }]);
    commitTransform();
    const scaled = read();
    assert.deepEqual(
      scaled.colWidths,
      initial.colWidths.map((w) => w / 2),
    );
    assert.deepEqual(
      scaled.rowHeights,
      initial.rowHeights.map((h) => h * 2),
    );
    assert.equal(
      scaled.colWidths.reduce((a, b) => a + b, 0),
      scaled.width,
    );
    assert.equal(
      scaled.rowHeights.reduce((a, b) => a + b, 0),
      scaled.height,
    );
    undo();
    assert.deepEqual(read(), initial);
    redo();
    assert.deepEqual(read(), scaled);
  } finally {
    runtime.dispose();
  }
});
