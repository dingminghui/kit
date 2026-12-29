import type { ExcelSelectionInfo, ExcelSheetMeta, ExcelViewerHandle } from "@kit/excel";
import { ExcelViewer } from "@kit/excel";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Copy, Grid2X2, Sheet, WrapText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Zoom, useSearch } from "../../components/Controls.js";
import { ToolbarButton } from "../../components/ui/ToolbarButton.js";
import { DownloadButton, Heading, SamplePicker, useLoading } from "../../components/Workbench.js";

const files = [
  "投放内容.xlsx",
  "材料明细-循证材料知识库01.csv",
  "league-table-formulas.xlsx",
  "supplier-quality.xlsx",
  "dataset-100kb.csv",
];
function ExcelHost() {
  const [file, setFile] = useState(files[0]);
  return <Workbook key={file} file={file} change={setFile} />;
}
function Workbook({ file, change }: { file: string; change: (name: string) => void }) {
  const viewer = useRef<ExcelViewerHandle>(null);
  const [sheets, setSheets] = useState<ExcelSheetMeta[]>([]);
  const [sheet, setSheet] = useState(0);
  const [selection, select] = useState<ExcelSelectionInfo>();
  const [scale, setScale] = useState(1);
  const [grid, setGrid] = useState(true);
  const [wrap, setWrap] = useState(false);
  const [message, notify] = useState("");
  const search = useSearch(viewer);
  const loading = useLoading();
  useEffect(() => {
    if (sheets.length) viewer.current?.selectCell({ row: 0, col: 0 });
  }, [sheets, sheet]);
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => notify(""), 2500);
    return () => clearTimeout(id);
  }, [message]);
  return (
    <main className="studio">
      <Heading title="电子表格" icon={Sheet}>
        <SamplePicker files={files} file={file} change={change} />
        <DownloadButton download={() => viewer.current?.download(file)} />
      </Heading>
      <div className="bar">
        <ToolbarButton
          label="网格线"
          icon={Grid2X2}
          aria-pressed={grid}
          onClick={() => setGrid(!grid)}
        >
          网格线
        </ToolbarButton>
        <ToolbarButton
          label="自动换行"
          icon={WrapText}
          aria-pressed={wrap}
          onClick={() => setWrap(!wrap)}
        >
          自动换行
        </ToolbarButton>
        <Zoom scale={scale} change={setScale} />
        <ToolbarButton
          label="复制选区"
          icon={Copy}
          disabled={!selection}
          onClick={() =>
            viewer.current?.copySelection().catch(() => notify("复制失败，请检查剪贴板权限"))
          }
        >
          复制
        </ToolbarButton>
        <span role="status">{message}</span>
        <div className="ml-auto">{search.bar}</div>
      </div>
      <div className="bar font-mono">
        <strong className="w-16 border-r border-border text-center text-primary">
          {selection?.address}
        </strong>
        <i className="px-2 font-serif text-secondary">fx</i>
        <output className="flex-1 overflow-x-auto whitespace-nowrap">
          {selection?.formula ?? selection?.value}
        </output>
        {selection?.formula && (
          <span className="max-w-1/3 truncate text-secondary">值 {selection.value}</span>
        )}
      </div>
      <div className="stage bg-card">
        <ExcelViewer
          viewerRef={viewer}
          source={`/samples/excel/${encodeURIComponent(file)}`}
          scale={scale}
          sheetIndex={sheet}
          onSheetChange={setSheet}
          wrap={wrap}
          gridLines={grid}
          selectedPosition={selection?.position}
          onSelectionChange={select}
          onCopy={() =>
            notify(navigator.clipboard ? "已复制 " + selection?.address : "浏览器不支持剪贴板")
          }
          onLoadSuccess={({ sheets }) => setSheets(sheets)}
          {...loading.events}
          {...search.props}
        />
        {loading.overlay}
      </div>
      <nav className="strip" aria-label="工作表">
        {sheets.map((s) => (
          <ToolbarButton
            key={s.index}
            label={s.name}
            aria-pressed={sheet === s.index}
            onClick={() => viewer.current?.selectSheet(s.index)}
          />
        ))}
        {sheets[sheet] && (
          <span className="ml-auto">
            {sheets[sheet].rowCount} 行 × {sheets[sheet].columnCount} 列
          </span>
        )}
      </nav>
    </main>
  );
}
export default { title: "Packages/Excel", tags: ["autodocs"] } satisfies Meta;
export const ControlledWorkbench: StoryObj = {
  name: "受控表格工作台",
  render: () => <ExcelHost />,
};
