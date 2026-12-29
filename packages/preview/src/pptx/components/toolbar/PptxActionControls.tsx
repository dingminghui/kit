import { Download, Search } from "lucide-react";
import type { RefObject } from "react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";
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
  return (
    <div className="flex items-center gap-0.5 px-1">
      <ToolbarButton
        label={searchOpen ? "关闭搜索" : "全文搜索 (Ctrl+F)"}
        active={searchOpen}
        onClick={onToggleSearch}
      >
        <Search />
      </ToolbarButton>
      <ToolbarButton label="下载 PPTX" onClick={onDownload}>
        <Download />
      </ToolbarButton>
      <PptxFullscreenButton container={container} />
    </div>
  );
}
