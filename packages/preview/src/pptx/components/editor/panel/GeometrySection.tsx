import type { LucideIcon } from "lucide-react";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Group,
  Trash2,
} from "lucide-react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import type { AlignAction, Geometry, LayerAction } from "../../../types.js";
import { alignElements } from "../../../utils/align.js";
import type { Workspace } from "../PptxEditorProvider.js";
import { NumberField, Section } from "./Fields.js";

const fields: [keyof Geometry, string, number?][] = [
  ["left", "X"],
  ["top", "Y"],
  ["width", "宽", 16],
  ["height", "高", 16],
  ["rotate", "旋转角度"],
];
const layers: [LayerAction, string, LucideIcon][] = [
  ["front", "置顶", ArrowUpToLine],
  ["forward", "上移", ArrowUp],
  ["backward", "下移", ArrowDown],
  ["back", "置底", ArrowDownToLine],
];
const alignments: [AlignAction, string, LucideIcon][] = [
  ["left", "左对齐", AlignStartVertical],
  ["center", "水平居中", AlignCenterVertical],
  ["right", "右对齐", AlignEndVertical],
  ["top", "顶端对齐", AlignStartHorizontal],
  ["middle", "垂直居中", AlignCenterHorizontal],
  ["bottom", "底端对齐", AlignEndHorizontal],
];
const distributions: [AlignAction, string, LucideIcon][] = [
  ["distribute-h", "水平等距分布", AlignHorizontalSpaceAround],
  ["distribute-v", "垂直等距分布", AlignVerticalSpaceAround],
];

export function GeometrySection({ workspace }: { workspace: Workspace }) {
  const { canvas, active, editor } = workspace;
  const { slideId } = active;
  const { selected } = canvas;
  const [item] = selected;
  const ids = selected.map((element) => element.uid);

  function handleAlign(action: AlignAction) {
    const updates = alignElements(selected, action);
    if (updates.length) canvas.commitGeometry(updates);
  }

  return (
    <Section title={selected.length === 1 ? "位置与尺寸" : `已选中 ${ids.length} 个元素`}>
      {selected.length === 1 && (
        <div className="grid grid-cols-2 gap-2">
          {fields.map(([key, label, min]) => (
            <NumberField
              key={key}
              label={label}
              min={min && Math.min(min, item[key] ?? min)}
              value={item[key] ?? 0}
              onChange={(value) => canvas.commitGeometry([{ uid: item.uid, [key]: value }])}
            />
          ))}
        </div>
      )}
      {selected.length >= 2 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-0.5">
            {alignments.map(([action, label, Icon]) => (
              <ToolbarButton key={action} label={label} onClick={() => handleAlign(action)}>
                <Icon />
              </ToolbarButton>
            ))}
            <span className="mx-0.5 h-5 w-px bg-border" />
            {distributions.map(([action, label, Icon]) => (
              <ToolbarButton
                key={action}
                label={label}
                disabled={selected.length < 3}
                onClick={() => handleAlign(action)}
              >
                <Icon />
              </ToolbarButton>
            ))}
          </div>
          <ToolbarButton
            label="组合选中元素"
            className="gap-1.5 border border-border"
            onClick={canvas.groupSelected}
          >
            <Group />
            组合
          </ToolbarButton>
        </div>
      )}
      <div className="flex items-center gap-1">
        {layers.map(([action, label, Icon]) => (
          <ToolbarButton
            key={action}
            label={label}
            onClick={() => editor.commitCommand({ type: "REORDER_ZINDEX", slideId, action, ids })}
          >
            <Icon />
          </ToolbarButton>
        ))}
        <ToolbarButton
          label="删除元素"
          className="ml-auto text-destructive"
          onClick={() => {
            canvas.session.finishText();
            editor.commitCommand({ type: "DELETE_ELEMENTS", slideId, ids });
            canvas.select([]);
          }}
        >
          <Trash2 />
        </ToolbarButton>
      </div>
    </Section>
  );
}
