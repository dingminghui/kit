import type { AlignAction, LayerAction } from "@kit/pptx";
import {
  ClipboardPaste,
  Copy,
  CopyPlus,
  FlipHorizontal2,
  FlipVertical2,
  Group,
  Lock,
  LockOpen,
  Scissors,
  Trash2,
  Ungroup,
} from "lucide-react";
import { ToolbarButton } from "../../../../../components/ui/ToolbarButton.js";
import type { EditorProps } from "../Toolbar.js";
import { toHexColor } from "./color.js";

const alignActions: readonly [AlignAction, string][] = [
  ["left", "左对齐"],
  ["center", "水平居中"],
  ["right", "右对齐"],
  ["top", "顶端对齐"],
  ["middle", "垂直居中"],
  ["bottom", "底端对齐"],
  ["distribute-h", "水平等距分布"],
  ["distribute-v", "垂直等距分布"],
];

const layerActions: readonly [LayerAction, string][] = [
  ["front", "置于顶层"],
  ["forward", "上移一层"],
  ["backward", "下移一层"],
  ["back", "置于底层"],
];

export function ArrangeTools({ editor }: EditorProps) {
  const selected = editor.selectedElements;
  const hasSelection = selected.length > 0;
  const single = selected.length === 1 ? selected[0] : undefined;
  const hasLocked = selected.some((item) => item.locked);
  const canEditSelected = hasSelection && !hasLocked;
  const canAlign = selected.length > 1 && !hasLocked;
  const canUngroup = single?.type === "group" && !single.locked;
  const canFlip =
    !!single &&
    !single.locked &&
    (single.type === "shape" || single.type === "image" || single.type === "text");
  const slide = editor.activeSlide;
  const slideBg =
    slide?.fill?.type === "color" ? toHexColor(slide.fill.value, "#ffffff") : "#ffffff";

  return (
    <>
      <div className="cluster border-r border-border pr-2">
        <ToolbarButton
          label="复制元素"
          icon={Copy}
          disabled={!hasSelection}
          onClick={editor.copy}
        />
        <ToolbarButton
          label="剪切元素"
          icon={Scissors}
          disabled={!canEditSelected}
          onClick={editor.cut}
        />
        <ToolbarButton
          label="粘贴元素"
          icon={ClipboardPaste}
          disabled={!slide}
          onClick={editor.paste}
        />
        <ToolbarButton
          label="创建副本"
          icon={CopyPlus}
          disabled={!hasSelection}
          onClick={editor.duplicateSelected}
        />
        <ToolbarButton
          label="删除元素"
          icon={Trash2}
          disabled={!canEditSelected}
          onClick={() => editor.deleteElements()}
        />
      </div>

      <div className="cluster border-r border-border pr-2">
        <select
          className="field disabled:opacity-50"
          disabled={!canAlign}
          aria-label="对齐与分布"
          value=""
          onChange={(e) => {
            const found = alignActions.find(([key]) => key === e.target.value);
            if (found) editor.alignElements(found[0]);
          }}
        >
          <option value="" disabled>
            对齐与分布
          </option>
          {alignActions.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>

        <select
          className="field disabled:opacity-50"
          disabled={!canEditSelected}
          aria-label="图层顺序"
          value=""
          onChange={(e) => {
            const found = layerActions.find(([key]) => key === e.target.value);
            if (found) editor.reorderZIndex(found[0]);
          }}
        >
          <option value="" disabled>
            图层顺序
          </option>
          {layerActions.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>

        <ToolbarButton
          label="组合"
          icon={Group}
          disabled={!canAlign}
          onClick={editor.groupSelected}
        />
        <ToolbarButton
          label="取消组合"
          icon={Ungroup}
          disabled={!canUngroup}
          onClick={() => editor.ungroup()}
        />
        <ToolbarButton
          label="水平翻转"
          icon={FlipHorizontal2}
          disabled={!canFlip}
          aria-pressed={!!single?.isFlipH}
          onClick={() => {
            if (single) editor.updateElementProps(single.uid, { isFlipH: !single.isFlipH });
          }}
        />
        <ToolbarButton
          label="垂直翻转"
          icon={FlipVertical2}
          disabled={!canFlip}
          aria-pressed={!!single?.isFlipV}
          onClick={() => {
            if (single) editor.updateElementProps(single.uid, { isFlipV: !single.isFlipV });
          }}
        />
        <ToolbarButton
          label={single?.locked ? "解锁元素" : "锁定元素"}
          icon={single?.locked ? Lock : LockOpen}
          disabled={!single}
          aria-pressed={!!single?.locked}
          onClick={() => {
            if (!single) return;
            editor.finishTextEdit();
            editor.setElementLocked(single.uid, !single.locked);
          }}
        />
      </div>

      {slide && (
        <label className="cluster text-xs text-secondary">
          页面背景
          <input
            type="color"
            aria-label="页面背景色"
            className="size-7 cursor-pointer rounded border border-border bg-card p-0.5"
            value={slideBg}
            onChange={(e) =>
              editor.updateSlideFill(slide.slideId, { type: "color", value: e.target.value })
            }
          />
        </label>
      )}
    </>
  );
}
