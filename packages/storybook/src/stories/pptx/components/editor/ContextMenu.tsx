import type { EditableElement, PptxEditorController } from "@kit/pptx";
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Group,
  Lock,
  Scissors,
  Trash2,
  Ungroup,
  Unlock,
} from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";

export interface ContextMenuState {
  x: number;
  y: number;
  element?: EditableElement;
}

interface ContextMenuProps {
  menu: ContextMenuState | null;
  editor: PptxEditorController;
  onClose: () => void;
}

interface MenuItem {
  label: string;
  shortcut?: string;
  icon: typeof Copy;
  disabled?: boolean;
  danger?: boolean;
  onSelect: () => void;
}

export function ContextMenu({ menu, editor, onClose }: ContextMenuProps) {
  useEffect(() => {
    if (!menu) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onClose);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onClose);
    };
  }, [menu, onClose]);

  if (!menu || typeof document === "undefined") return null;

  const selected = editor.selectedElements;
  const hasSelection = selected.length > 0;
  const anyUnlocked = selected.some((item) => !item.locked);
  const canGroup = selected.filter((item) => !item.locked).length >= 2;
  const canUngroup =
    selected.length === 1 &&
    !selected[0].locked &&
    (selected[0].type === "group" || selected[0].type === "diagram");

  const items: (MenuItem | "sep")[] = [
    {
      label: "复制",
      shortcut: "⌘C",
      icon: Copy,
      disabled: !hasSelection,
      onSelect: editor.copy,
    },
    {
      label: "剪切",
      shortcut: "⌘X",
      icon: Scissors,
      disabled: !anyUnlocked,
      onSelect: editor.cut,
    },
    {
      label: "粘贴",
      shortcut: "⌘V",
      icon: ClipboardPaste,
      onSelect: editor.paste,
    },
    {
      label: "复制一份",
      shortcut: "⌘D",
      icon: CopyPlus,
      disabled: !hasSelection,
      onSelect: editor.duplicateSelected,
    },
    "sep",
    {
      label: "置于顶层",
      shortcut: "⇧⌘]",
      icon: ArrowUpToLine,
      disabled: !anyUnlocked,
      onSelect: () => editor.reorderZIndex("front"),
    },
    {
      label: "上移一层",
      shortcut: "⌘]",
      icon: ArrowUp,
      disabled: !anyUnlocked,
      onSelect: () => editor.reorderZIndex("forward"),
    },
    {
      label: "下移一层",
      shortcut: "⌘[",
      icon: ArrowDown,
      disabled: !anyUnlocked,
      onSelect: () => editor.reorderZIndex("backward"),
    },
    {
      label: "置于底层",
      shortcut: "⇧⌘[",
      icon: ArrowDownToLine,
      disabled: !anyUnlocked,
      onSelect: () => editor.reorderZIndex("back"),
    },
    "sep",
    {
      label: "组合",
      shortcut: "⌘G",
      icon: Group,
      disabled: !canGroup,
      onSelect: editor.groupSelected,
    },
    {
      label: "取消组合",
      shortcut: "⇧⌘G",
      icon: Ungroup,
      disabled: !canUngroup,
      onSelect: () => editor.ungroup(),
    },
    {
      label: anyUnlocked ? "锁定元素" : "解锁元素",
      shortcut: "⌘L",
      icon: anyUnlocked ? Lock : Unlock,
      disabled: !hasSelection,
      onSelect: () => {
        for (const item of selected) editor.setElementLocked(item.uid, anyUnlocked);
      },
    },
    "sep",
    {
      label: "删除",
      shortcut: "⌫",
      icon: Trash2,
      disabled: !anyUnlocked,
      danger: true,
      onSelect: () =>
        editor.deleteElements(selected.filter((item) => !item.locked).map((item) => item.uid)),
    },
  ];

  const left = Math.min(menu.x, window.innerWidth - 210);
  const top = Math.min(menu.y, window.innerHeight - 360);

  return createPortal(
    <div
      role="menu"
      tabIndex={-1}
      aria-label="画布右键菜单"
      className="fixed z-50 w-48 rounded-md border border-border bg-popover p-1 text-xs text-popover-foreground shadow-lg"
      style={{ left: Math.max(8, left), top: Math.max(8, top) }}
      onPointerDown={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.preventDefault()}
    >
      {items.map((item, idx) => {
        if (item === "sep") {
          return <div key={`sep-${idx}`} className="my-1 h-px bg-border" />;
        }
        const Icon = item.icon;
        return (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-40 ${
              item.danger ? "text-danger" : ""
            }`}
            onClick={() => {
              item.onSelect();
              onClose();
            }}
          >
            <Icon className="size-3.5 shrink-0" />
            <span className="flex-1">{item.label}</span>
            {item.shortcut && <span className="text-[11px] text-secondary">{item.shortcut}</span>}
          </button>
        );
      })}
    </div>,
    document.body,
  );
}
