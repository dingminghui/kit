import { useRef, useState } from "react";
import type { PreviewSource } from "../../types.js";
import { useExcelSearch } from "../hooks/useExcelSearch.js";
import { useExcelSelection } from "../hooks/useExcelSelection.js";
import type { ExcelPreviewProps, Workbook } from "../types.js";
import { downloadExcel } from "../utils/actions.js";
import { columnLabel } from "../utils/format.js";
import { ExcelFormulaBar } from "./ExcelFormulaBar.js";
import { ExcelSearchBar } from "./ExcelSearchBar.js";
import { ExcelSheetTabs } from "./ExcelSheetTabs.js";
import { ExcelGrid } from "./grid/ExcelGrid.js";
import { ExcelToolbar } from "./toolbar/ExcelToolbar.js";

interface ViewerProps extends ExcelPreviewProps {
  source: PreviewSource;
  book: Workbook;
  buffer: ArrayBuffer;
}
export function ExcelViewer(props: ViewerProps) {
  const {
    book,
    source,
    buffer,
    fileName,
    defaultScale = 1,
    showToolbar = true,
    onSheetChange,
  } = props;
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(Math.min(200, Math.max(50, Math.round(defaultScale * 100))));
  const [wrap, setWrap] = useState(false);
  const [gridLines, setGridLines] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const sheet = book.sheets[index];
  const selection = useExcelSelection(sheet);
  const search = useExcelSearch(sheet, selection.select);
  const { position, cell } = selection;
  const column = sheet.columns[position.col];
  const row = sheet.rows[position.row];
  const address = column && row ? columnLabel(column.number) + row.number : "";
  function closeSearch() {
    search.changeQuery("");
    setSearchOpen(false);
    viewport.current?.focus({ preventScroll: true });
  }
  function changeSheet(next: number) {
    if (next === index) return;
    search.changeQuery("");
    setSearchOpen(false);
    selection.select({ row: 0, col: 0 });
    setIndex(next);
    onSheetChange?.(next);
  }
  return (
    <div
      ref={container}
      tabIndex={-1}
      className="@container relative flex min-h-0 flex-1 flex-col bg-background outline-none"
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
          event.preventDefault();
          setSearchOpen(true);
          input.current?.focus();
          input.current?.select();
        } else if (searchOpen && event.key === "Escape" && !event.nativeEvent.isComposing)
          closeSearch();
      }}
    >
      {showToolbar && (
        <ExcelToolbar
          container={container}
          zoom={zoom}
          onZoom={setZoom}
          wrap={wrap}
          onWrap={() => setWrap(!wrap)}
          gridLines={gridLines}
          onGridLines={() => setGridLines(!gridLines)}
          searchOpen={searchOpen}
          onToggleSearch={() => {
            if (searchOpen) closeSearch();
            else setSearchOpen(true);
          }}
          onDownload={() => downloadExcel(buffer, source, book.format, fileName)}
        />
      )}
      {searchOpen && <ExcelSearchBar input={input} search={search} onClose={closeSearch} />}
      <ExcelFormulaBar
        address={address}
        value={cell?.formula ?? cell?.text ?? ""}
        message={selection.message}
        onCopy={selection.copy}
      />
      <ExcelGrid
        key={index}
        viewport={viewport}
        sheet={sheet}
        position={position}
        onSelect={selection.select}
        onKeyDown={selection.onKeyDown}
        scale={zoom / 100}
        gridLines={gridLines}
        wrap={wrap}
        hits={search.hits}
        active={search.active}
      />
      <ExcelSheetTabs sheets={book.sheets} index={index} onChange={changeSheet} />
    </div>
  );
}
