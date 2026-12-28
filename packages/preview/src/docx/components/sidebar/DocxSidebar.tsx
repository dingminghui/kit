import type { RefObject } from "react";
import { SidebarDrawer } from "../../../components/ui/SidebarDrawer.js";
import { DocxOutlineTree, type DocxOutlineTreeProps } from "./DocxOutlineTree.js";

export interface DocxSidebarProps extends DocxOutlineTreeProps {
  container: RefObject<HTMLDivElement | null>;
  onClose: () => void;
}

export function DocxSidebar({ container, onClose, ...treeProps }: DocxSidebarProps) {
  return (
    <SidebarDrawer
      container={container}
      label="Word 侧边栏"
      onClose={onClose}
      header={<h2 className="rounded-lg bg-muted px-3 py-2 text-sm font-medium">目录大纲</h2>}
    >
      <DocxOutlineTree {...treeProps} />
    </SidebarDrawer>
  );
}
