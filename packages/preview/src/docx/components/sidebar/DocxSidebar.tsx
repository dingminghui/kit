import { DocxOutlineTree, type DocxOutlineTreeProps } from "./DocxOutlineTree.js";

export function DocxSidebar(props: DocxOutlineTreeProps) {
  return (
    <aside
      aria-label="Word 侧边栏"
      className="flex min-h-0 w-60 max-w-1/2 shrink-0 flex-col border-r border-border bg-card sm:w-64"
    >
      <h2 className="m-2 rounded-lg bg-muted px-3 py-2 text-sm font-medium">目录大纲</h2>
      <DocxOutlineTree {...props} />
    </aside>
  );
}
