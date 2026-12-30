import { Lock, LockOpen } from "lucide-react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";
import { ChartEditor } from "./ChartEditor.js";
import { Opacity } from "./Opacity.js";
import { TextFormat } from "./TextFormat.js";
import type { EditorProps } from "./Toolbar.js";

const fields = [
  ["left", "X"],
  ["top", "Y"],
  ["width", "宽"],
  ["height", "高"],
  ["rotate", "旋转"],
] as const;
function Geometry({ editor }: EditorProps) {
  const [item] = editor.selectedElements;
  if (!item) return <p className="text-xs text-secondary">选择画布元素以调整属性</p>;
  if (editor.selectedElements.length > 1)
    return <p>已选中 {editor.selectedElements.length} 个元素</p>;
  return (
    <fieldset className="grid grid-cols-2 gap-2" disabled={item.locked}>
      <label className="cluster col-span-2 rounded-md bg-muted px-2 text-xs text-secondary">
        名称
        <input
          className="h-8 min-w-0 flex-1 text-foreground"
          type="text"
          aria-label="元素名称"
          value={item.name ?? ""}
          placeholder={item.type}
          onChange={(e) => editor.renameElement(item.uid, e.target.value)}
        />
      </label>
      {fields.map(([key, label]) => {
        const min = key === "width" || key === "height" ? 1 : undefined;
        return (
          <label key={key} className="cluster rounded-md bg-muted px-2 text-xs text-secondary">
            {label}
            <input
              className="h-8 min-w-0 flex-1 text-foreground"
              type="number"
              min={min}
              step="any"
              value={Number((item[key] ?? 0).toFixed(2))}
              onChange={(e) => {
                const value = e.target.valueAsNumber;
                if (Number.isFinite(value) && value >= (min ?? -Infinity))
                  editor.updateElementsGeometry([{ uid: item.uid, [key]: value }]);
              }}
            />
          </label>
        );
      })}
      <Opacity editor={editor} item={item} />
    </fieldset>
  );
}
export function Inspector({ editor }: EditorProps) {
  const [item] = editor.selectedElements;
  return (
    <aside
      data-pptx-keep-text-edit=""
      className="w-64 shrink-0 divide-y divide-border overflow-y-auto border-l border-border bg-card"
    >
      {editor.selectedElements.length === 1 && item.type === "chart" && (
        <ChartEditor key={item.uid} chart={item} editor={editor} />
      )}
      <section className="p-4">
        <h2 className="caption">文字格式</h2>
        <TextFormat editor={editor} />
      </section>
      <section className="p-4">
        <h2 className="caption">位置与尺寸</h2>
        <Geometry editor={editor} />
      </section>
      <section className="p-4">
        <div className="flex justify-between">
          <h2 className="caption">图层 · {editor.scopeElements.length}</h2>
          {editor.activeGroup && <ToolbarButton label="退出组合" onClick={editor.exitGroup} />}
        </div>
        {editor.scopeElements
          .slice()
          .reverse()
          .map((item) => (
            <div key={item.uid} className="cluster py-0.5">
              <ToolbarButton
                className="min-w-0 flex-1 justify-start"
                label={item.name || item.type}
                aria-pressed={editor.selectedIds.includes(item.uid)}
                onClick={(e) => {
                  let ids = [item.uid];
                  if (e.shiftKey) {
                    ids = editor.selectedIds.includes(item.uid)
                      ? editor.selectedIds.filter((id) => id !== item.uid)
                      : [...editor.selectedIds, item.uid];
                  }
                  editor.selectElements(ids);
                }}
                onDoubleClick={() => {
                  if (item.type === "group") editor.enterGroup(item.uid);
                  else editor.startTextEdit(item.uid);
                }}
              >
                <span className="truncate">{item.name || item.type}</span>
              </ToolbarButton>
              <ToolbarButton
                icon={item.locked ? Lock : LockOpen}
                label={(item.locked ? "解锁" : "锁定") + (item.name || item.type)}
                aria-pressed={!!item.locked}
                onClick={() => {
                  editor.finishTextEdit();
                  editor.setElementLocked(item.uid, !item.locked);
                }}
              />
            </div>
          ))}
      </section>
    </aside>
  );
}
