import type { PDFDocumentProxy } from "pdfjs-dist";
import type { RefObject } from "react";
import { SidebarDrawer } from "../../../components/ui/SidebarDrawer.js";
import type { PdfPageSize, PdfRotation, PdfSidebarTab } from "../../types.js";
import { PdfOutlineTree } from "./PdfOutlineTree.js";
import { PdfThumbnailList } from "./PdfThumbnailList.js";

const SIDEBAR_TABS: { value: PdfSidebarTab; label: string }[] = [
  { value: "thumbnails", label: "缩略图" },
  { value: "outline", label: "目录大纲" },
];

export interface PdfSidebarProps {
  container: RefObject<HTMLDivElement | null>;
  pdf: PDFDocumentProxy;
  page: number;
  tab: PdfSidebarTab;
  rotation: PdfRotation;
  estimate: PdfPageSize;
  onTab: (tab: PdfSidebarTab) => void;
  onNavigate: (page: number) => void;
  onClose: () => void;
}

/** 选项卡状态由预览器保存，收起后释放侧栏画布。 */
export function PdfSidebar({
  container,
  pdf,
  page,
  tab,
  rotation,
  estimate,
  onTab,
  onNavigate,
  onClose,
}: PdfSidebarProps) {
  return (
    <SidebarDrawer
      container={container}
      label="PDF 侧边栏"
      onClose={onClose}
      header={
        <div role="group" aria-label="侧边栏内容" className="flex rounded-lg bg-muted p-1 text-sm">
          {SIDEBAR_TABS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={tab === value}
              onClick={() => onTab(value)}
              className="flex-1 cursor-pointer rounded-md px-2 py-1.5 text-muted-foreground hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
            >
              {label}
            </button>
          ))}
        </div>
      }
    >
      {tab === "outline" ? (
        <PdfOutlineTree pdf={pdf} page={page} onNavigate={onNavigate} />
      ) : (
        <PdfThumbnailList
          page={page}
          numPages={pdf.numPages}
          rotation={rotation}
          estimate={estimate}
          onNavigate={onNavigate}
        />
      )}
    </SidebarDrawer>
  );
}
