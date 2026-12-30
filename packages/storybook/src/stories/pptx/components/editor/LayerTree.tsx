import type { EditableElement } from "@kit/pptx";
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Lock,
  LockOpen,
  Square,
  Table as TableIcon,
  Type,
} from "lucide-react";
import { useEffect, useState } from "react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import type { EditorProps } from "./Toolbar.js";

function stripHtmlText(html?: string): string {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function summarizeText(text: string, maxLen = 14): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen)}…`;
}

function isContainer(
  item: EditableElement,
): item is Extract<EditableElement, { type: "group" | "diagram" }> {
  return (item.type === "group" || item.type === "diagram") && item.elements.length > 0;
}

function findFirstText(elements: readonly EditableElement[]): string {
  for (const child of elements) {
    if (child.type === "text" || child.type === "shape") {
      const text = stripHtmlText(child.content);
      if (text) return text;
    } else if (isContainer(child)) {
      const nested = findFirstText(child.elements);
      if (nested) return nested;
    }
  }
  return "";
}

function getTypeLabel(type: EditableElement["type"]): string {
  switch (type) {
    case "text":
      return "文本";
    case "shape":
      return "形状";
    case "image":
      return "图片";
    case "table":
      return "表格";
    case "chart":
      return "图表";
    case "math":
      return "公式";
    case "group":
      return "组合";
    case "diagram":
      return "图示";
    case "audio":
      return "音频";
    case "video":
      return "视频";
    default:
      return type;
  }
}

function getLayerLabel(item: EditableElement): string {
  const named = item.name?.trim();
  if (named) return named;

  if (item.type === "text" || item.type === "shape") {
    const text = stripHtmlText(item.content);
    if (text) return summarizeText(text);
    return getTypeLabel(item.type);
  }

  if (item.type === "group" || item.type === "diagram") {
    const prefix = getTypeLabel(item.type);
    const preview = findFirstText(item.elements);
    if (preview) return `${prefix} · ${summarizeText(preview, 10)}`;
    return `${prefix} (${item.elements.length})`;
  }

  return getTypeLabel(item.type);
}

function LayerIcon({ item, expanded }: { item: EditableElement; expanded: boolean }) {
  const cls = "size-3.5 shrink-0 text-secondary";
  if (item.type === "group" || item.type === "diagram") {
    return expanded ? <FolderOpen className={cls} /> : <Folder className={cls} />;
  }
  if (item.type === "text") return <Type className={cls} />;
  if (item.type === "shape") return <Square className={cls} />;
  if (item.type === "image") return <ImageIcon className={cls} />;
  if (item.type === "table") return <TableIcon className={cls} />;
  if (item.type === "chart") return <BarChart3 className={cls} />;
  return <Layers className={cls} />;
}

function countAllElements(elements: readonly EditableElement[]): number {
  let total = 0;
  for (const item of elements) {
    total++;
    if (isContainer(item)) total += countAllElements(item.elements);
  }
  return total;
}

function samePath(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

interface LayerNodeProps {
  editor: EditorProps["editor"];
  item: EditableElement;
  ancestorPath: string[];
  expandedIds: ReadonlySet<string>;
  onToggleExpand: (uid: string) => void;
}

function LayerNode({ editor, item, ancestorPath, expandedIds, onToggleExpand }: LayerNodeProps) {
  const hasChildren = isContainer(item);
  const expanded = hasChildren && expandedIds.has(item.uid);
  const depth = ancestorPath.length;
  const label = getLayerLabel(item);
  const selected =
    editor.selectedIds.includes(item.uid) && samePath(editor.activeGroupPath, ancestorPath);

  function handleSelect(shiftKey: boolean) {
    if (shiftKey && samePath(editor.activeGroupPath, ancestorPath)) {
      const nextIds = editor.selectedIds.includes(item.uid)
        ? editor.selectedIds.filter((id) => id !== item.uid)
        : [...editor.selectedIds, item.uid];
      editor.selectElements(nextIds, ancestorPath);
      return;
    }
    editor.selectElements([item.uid], ancestorPath);
  }

  function handleDoubleClick() {
    if (hasChildren) {
      onToggleExpand(item.uid);
      return;
    }
    if (item.type === "text" || item.type === "shape") {
      editor.selectElements([item.uid], ancestorPath);
      editor.startTextEdit(item.uid);
    }
  }

  return (
    <div>
      <div className="cluster py-0.5" style={{ paddingLeft: depth * 12 }}>
        {hasChildren ? (
          <button
            type="button"
            className="grid size-5 shrink-0 place-items-center rounded text-secondary hover:bg-muted hover:text-foreground"
            aria-expanded={expanded}
            aria-label={`${expanded ? "收起" : "展开"}${label}`}
            onClick={() => onToggleExpand(item.uid)}
          >
            {expanded ? (
              <ChevronDown className="size-3.5" />
            ) : (
              <ChevronRight className="size-3.5" />
            )}
          </button>
        ) : (
          <span className="w-5 shrink-0" aria-hidden="true" />
        )}

        <ToolbarButton
          className="min-w-0 flex-1 justify-start gap-1.5 px-1.5"
          label={label}
          aria-pressed={selected}
          onClick={(e) => handleSelect(e.shiftKey)}
          onDoubleClick={handleDoubleClick}
        >
          <LayerIcon item={item} expanded={expanded} />
          <span className={item.locked ? "truncate opacity-60" : "truncate"}>{label}</span>
        </ToolbarButton>

        <ToolbarButton
          icon={item.locked ? Lock : LockOpen}
          label={`${item.locked ? "解锁" : "锁定"}${label}`}
          aria-pressed={!!item.locked}
          onClick={() => {
            editor.finishTextEdit();
            editor.setElementLocked(item.uid, !item.locked);
          }}
        />
      </div>

      {hasChildren &&
        expanded &&
        item.elements
          .slice()
          .reverse()
          .map((child) => (
            <LayerNode
              key={child.uid}
              editor={editor}
              item={child}
              ancestorPath={[...ancestorPath, item.uid]}
              expandedIds={expandedIds}
              onToggleExpand={onToggleExpand}
            />
          ))}
    </div>
  );
}

export function LayerTree({ editor }: EditorProps) {
  const elements = editor.activeSlide?.elements ?? [];
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const activePathKey = editor.activeGroupPath.join("\0");

  // 画布穿透选中深层子元素时，自动展开其祖先组合以便图层树高亮可见。
  useEffect(() => {
    if (!editor.activeGroupPath.length) return;
    setExpandedIds((prev) => {
      if (editor.activeGroupPath.every((id) => prev.has(id))) return prev;
      const next = new Set(prev);
      for (const id of editor.activeGroupPath) next.add(id);
      return next;
    });
  }, [activePathKey, editor.activeGroupPath]);

  function toggleExpand(uid: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  }

  const total = countAllElements(elements);

  return (
    <section className="p-4">
      <div className="flex items-center justify-between">
        <h2 className="caption">图层 · {total}</h2>
        {editor.activeGroup && <ToolbarButton label="退出组合" onClick={editor.exitGroup} />}
      </div>
      {elements
        .slice()
        .reverse()
        .map((item) => (
          <LayerNode
            key={item.uid}
            editor={editor}
            item={item}
            ancestorPath={[]}
            expandedIds={expandedIds}
            onToggleExpand={toggleExpand}
          />
        ))}
    </section>
  );
}
