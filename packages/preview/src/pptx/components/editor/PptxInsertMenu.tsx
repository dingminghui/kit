import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import type { LucideIcon } from "lucide-react";
import {
  ArrowBigRight,
  ChevronDown,
  Circle,
  ImagePlus,
  Plus,
  RectangleHorizontal,
  SquareRoundCorner,
  Triangle,
  Type,
} from "lucide-react";
import { useRef } from "react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";
import type { ShapeKind } from "../../types.js";
import { createImage, createShape, createTextBox, imageSize } from "../../utils/insert.js";
import type { Workspace } from "./PptxEditorProvider.js";

const shapes: [ShapeKind, string, LucideIcon][] = [
  ["rect", "矩形", RectangleHorizontal],
  ["roundRect", "圆角矩形", SquareRoundCorner],
  ["ellipse", "椭圆", Circle],
  ["triangle", "三角形", Triangle],
  ["rightArrow", "右箭头", ArrowBigRight],
];

const itemClass =
  "flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-popover-foreground outline-none select-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground [&_svg]:size-4 [&_svg]:shrink-0";

export function PptxInsertMenu({ workspace }: { workspace: Workspace }) {
  const { editor, assets, insert } = workspace;
  const { size, themeColors } = editor.presentation;
  const fileInput = useRef<HTMLInputElement>(null);

  async function pickImage(file: File) {
    const { url } = assets.registerBlob(file);
    try {
      const dims = await imageSize(url);
      insert(createImage(size, { ...dims, url }));
    } catch {
      // 无效图片忽略插入。
    }
  }

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <ToolbarButton label="插入" className="gap-1">
            <Plus />
            插入
            <ChevronDown />
          </ToolbarButton>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="start"
            sideOffset={6}
            collisionPadding={8}
            aria-label="插入元素"
            className="z-50 w-40 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md"
          >
            <DropdownMenu.Item className={itemClass} onSelect={() => insert(createTextBox(size))}>
              <Type />
              文本框
            </DropdownMenu.Item>
            <DropdownMenu.Item className={itemClass} onSelect={() => fileInput.current?.click()}>
              <ImagePlus />
              插入图片
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            {shapes.map(([kind, label, Icon]) => (
              <DropdownMenu.Item
                key={kind}
                className={itemClass}
                onSelect={() =>
                  insert(
                    createShape(size, kind, themeColors[4] || themeColors[0] || "var(--primary)"),
                  )
                }
              >
                <Icon />
                {label}
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        aria-label="选择本地图片"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void pickImage(file);
        }}
      />
    </>
  );
}
