import { Download, LoaderCircle, Search } from "lucide-react";
import type { RefObject } from "react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";
import { usePptxWorkspace } from "../editor/PptxEditorProvider.js";
import { PptxFullscreenButton } from "./PptxFullscreenButton.js";

export interface PptxActionControlsProps {
  container: RefObject<HTMLDivElement | null>;
  searchOpen: boolean;
  onToggleSearch: () => void;
  onDownload: () => void;
}

export function PptxActionControls({
  container,
  searchOpen,
  onToggleSearch,
  onDownload,
}: PptxActionControlsProps) {
  const exporting = usePptxWorkspace()?.exporting;
  const label = exporting ? "导出 PPTX" : "下载 PPTX";
  return (
    <div className="flex items-center gap-0.5 px-1">
      <ToolbarButton
        label={searchOpen ? "关闭搜索" : "全文搜索 (Ctrl+F)"}
        active={searchOpen}
        onClick={onToggleSearch}
      >
        <Search />
      </ToolbarButton>
      <ToolbarButton
        label={exporting?.busy ? "正在导出 PPTX" : label}
        disabled={exporting?.busy}
        onClick={exporting?.start ?? onDownload}
      >
        {exporting?.busy ? <LoaderCircle className="animate-spin" /> : <Download />}
      </ToolbarButton>
      <PptxFullscreenButton container={container} />
    </div>
  );
}
