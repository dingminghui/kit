import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown } from "lucide-react";
import type { RefObject } from "react";
import { ToolbarButton } from "../../../components/ui/ToolbarButton.js";
import type { PptxFitMode } from "../../types.js";

const MODES = {
  auto: "自动缩放",
  "fit-width": "适应宽度",
  "fit-page": "适应整页",
} as const;

type ZoomModeKey = keyof typeof MODES;

const PRESET_PERCENTS = [50, 75, 100, 125, 150, 200] as const;

export interface PptxZoomMenuProps {
  container: RefObject<HTMLDivElement | null>;
  fitMode: PptxFitMode;
  scale: number;
  onFit: (mode: PptxFitMode) => void;
  onZoom: (scale: number) => void;
}

const radioItemClass =
  "flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none select-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[state=checked]:font-medium";

export function PptxZoomMenu({ fitMode, scale, onFit, onZoom }: PptxZoomMenuProps) {
  const percent = Math.round(scale * 100);
  const selected = fitMode === "custom" ? String(percent) : fitMode;
  const triggerLabel = fitMode === "custom" ? `${percent}%` : MODES[fitMode];

  function handleSelect(value: string) {
    if (value === "auto" || value === "fit-width" || value === "fit-page") {
      onFit(value);
      return;
    }
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) onZoom(numeric / 100);
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <ToolbarButton label="缩放选项" className="w-24 gap-1">
          {triggerLabel} <ChevronDown className="text-muted-foreground" />
        </ToolbarButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="center"
          sideOffset={6}
          collisionPadding={8}
          aria-label="缩放选项"
          className="z-50 max-h-72 w-40 overflow-y-auto overscroll-contain rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md"
        >
          <DropdownMenu.RadioGroup value={selected} onValueChange={handleSelect}>
            {(Object.keys(MODES) as ZoomModeKey[]).map((key) => (
              <DropdownMenu.RadioItem key={key} value={key} className={radioItemClass}>
                <span className="size-4 shrink-0">
                  <DropdownMenu.ItemIndicator>
                    <Check className="size-4" />
                  </DropdownMenu.ItemIndicator>
                </span>
                <span>{MODES[key]}</span>
              </DropdownMenu.RadioItem>
            ))}
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            {PRESET_PERCENTS.map((value) => (
              <DropdownMenu.RadioItem key={value} value={String(value)} className={radioItemClass}>
                <span className="size-4 shrink-0">
                  <DropdownMenu.ItemIndicator>
                    <Check className="size-4" />
                  </DropdownMenu.ItemIndicator>
                </span>
                <span>{value}%</span>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
