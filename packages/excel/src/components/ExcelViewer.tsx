import type { Ref } from "react";
import { useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { useExcelSearch } from "../hooks/useExcelSearch.js";
import { useExcelSelection } from "../hooks/useExcelSelection.js";
import { useExcelWorkbook } from "../hooks/useExcelWorkbook.js";
import { useLatest } from "../hooks/useLatest.js";
import type { ExcelViewerHandle, ExcelViewerProps, Sheet } from "../types.js";
import { downloadExcel } from "../utils/actions.js";
import { ExcelGrid } from "./grid/ExcelGrid.js";

type SheetHandle = Omit<ExcelViewerHandle, "reload" | "download" | "selectSheet">;

function Worksheet({
  sheet,
  options,
  controls,
}: {
  sheet: Sheet;
  options: ExcelViewerProps;
  controls: Ref<SheetHandle>;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const { position, select, onKeyDown, copy } = useExcelSelection(sheet, options);
  const { hits, active, ...search } = useExcelSearch(sheet, select, options);
  useImperativeHandle(controls, () => ({ ...search, selectCell: select, copySelection: copy }));
  const { scale = 1, wrap = false, gridLines = true } = options;
  return (
    <ExcelGrid
      sheet={sheet}
      viewport={viewport}
      position={position}
      onSelect={select}
      onKeyDown={options.disableKeyboard ? undefined : onKeyDown}
      hits={hits}
      active={active}
      scale={scale > 0 && Number.isFinite(scale) ? scale : 1}
      wrap={wrap}
      gridLines={gridLines}
    />
  );
}

export function ExcelViewer(props: ExcelViewerProps) {
  const { state, reload } = useExcelWorkbook(props);
  const { source, className, style, sheetIndex, onSheetChange } = props;
  const controls = useRef<SheetHandle>(null);
  const [current, setCurrent] = useState(0);
  useLayoutEffect(() => {
    setCurrent(0);
  }, [source]);
  const sheets = state.status === "ready" ? state.book.sheets : [];
  function clamp(value: number) {
    return Math.max(0, Math.min(sheets.length - 1, Math.trunc(value) || 0));
  }
  const index = clamp(sheetIndex ?? current);
  const handle = useLatest({
    reload,
    state,
    source,
    fileName: props.fileName,
    clamp,
    index,
    sheetIndex,
    onSheetChange,
  });
  useImperativeHandle(
    props.viewerRef,
    () => ({
      reload: () => handle.current.reload(),
      download(name) {
        const current = handle.current;
        if (current.state.status === "ready" && current.source)
          downloadExcel(
            current.state.buffer,
            current.source,
            current.state.book.format,
            name ?? current.fileName,
          );
      },
      selectSheet(value) {
        const current = handle.current;
        const next = current.clamp(value);
        if (next === current.index) return;
        if (current.sheetIndex === undefined) setCurrent(next);
        current.onSheetChange?.(next);
      },
      selectCell: (value) => controls.current?.selectCell(value),
      async copySelection() {
        await controls.current?.copySelection();
      },
      searchNext: () => controls.current?.searchNext(),
      searchPrev: () => controls.current?.searchPrev(),
      goToMatch: (index) => controls.current?.goToMatch(index),
      clearSearch: () => controls.current?.clearSearch(),
    }),
    [handle],
  );
  return (
    <div
      data-viewer="excel"
      data-status={state.status}
      data-sheet-index={index}
      className={className}
      style={{ width: "100%", height: "100%", ...style }}
    >
      {sheets[index] && (
        <Worksheet key={index} sheet={sheets[index]} options={props} controls={controls} />
      )}
    </div>
  );
}
