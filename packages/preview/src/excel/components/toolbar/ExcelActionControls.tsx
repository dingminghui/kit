import { Download, Search } from "lucide-react";
import type { RefObject } from "react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";
import { ExcelFullscreenButton } from "./ExcelFullscreenButton.js";

export interface ExcelActionControlsProps {
  container: RefObject<HTMLDivElement | null>;
  searchOpen: boolean;
  onToggleSearch: () => void;
  onDownload: () => void;
}

export function ExcelActionControls({
  container,
  searchOpen,
  onToggleSearch,
  onDownload,
}: ExcelActionControlsProps) {
  return (
    <div className="flex items-center gap-0.5 px-1">
      <ToolbarButton
        label={searchOpen ? "关闭搜索" : "工作表内搜索 (Ctrl+F)"}
        active={searchOpen}
        onClick={onToggleSearch}
      >
        <Search />
      </ToolbarButton>
      <ToolbarButton label="下载原文件" onClick={onDownload}>
        <Download />
      </ToolbarButton>
      <ExcelFullscreenButton container={container} />
    </div>
  );
}
