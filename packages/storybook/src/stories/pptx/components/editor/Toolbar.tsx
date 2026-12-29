import type { PptxEditorController } from "@kit/pptx";
import {
  Circle,
  Download,
  Group,
  ImagePlus,
  RectangleHorizontal,
  Redo2,
  Type,
  Undo2,
  Ungroup,
} from "lucide-react";
import { useRef, useState } from "react";
import { ToolbarButton } from "../../../../components/ui/ToolbarButton.js";

export type EditorProps = { editor: PptxEditorController };

export function ExportButton({ editor }: EditorProps) {
  const [message, setMessage] = useState("");
  async function download() {
    setMessage("");
    try {
      const result = await editor.downloadPptx("山野来信.pptx");
      if (result.warnings.length) setMessage(result.warnings[0].message);
    } catch {
      setMessage("导出失败，请重试");
    }
  }
  return (
    <div className="cluster">
      {message && (
        <span role="status" className="max-w-48 text-wrap text-danger">
          {message}
        </span>
      )}
      <ToolbarButton
        icon={Download}
        className="primary"
        label="导出 .pptx"
        disabled={!editor.numSlides || editor.isExporting}
        onClick={download}
      >
        {editor.isExporting ? "导出中" : "导出 .pptx"}
      </ToolbarButton>
    </div>
  );
}

export function History({ editor }: EditorProps) {
  return (
    <div className="cluster">
      <ToolbarButton
        label="撤销"
        icon={Undo2}
        disabled={!editor.canUndo && !editor.editingElementId}
        onClick={editor.undo}
      />
      <ToolbarButton label="重做" icon={Redo2} disabled={!editor.canRedo} onClick={editor.redo} />
      <span className="px-1 font-mono text-xs text-secondary">v{editor.version}</span>
    </div>
  );
}

function ImagePicker({ editor }: EditorProps) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);
  async function insert(file: File) {
    setError(false);
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      editor.insertImage(
        { url, width: img.naturalWidth, height: img.naturalHeight },
        { name: file.name },
      );
    } catch {
      URL.revokeObjectURL(url);
      setError(true);
    }
  }
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        accept="image/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void insert(file);
          e.target.value = "";
        }}
      />
      <ToolbarButton label="插入图片" icon={ImagePlus} onClick={() => input.current?.click()} />
      {error && <span role="alert">图片无法读取</span>}
    </>
  );
}

const actions = [
  ["left", "左对齐"],
  ["center", "水平居中"],
  ["right", "右对齐"],
  ["top", "顶端对齐"],
  ["middle", "垂直居中"],
  ["bottom", "底端对齐"],
] as const;
export function Toolbar({ editor }: EditorProps) {
  const multi =
    editor.selectedElements.length > 1 && !editor.selectedElements.some((item) => item.locked);
  return (
    <div className="bar">
      <History editor={editor} />
      <div className="cluster border-x border-border px-2">
        <ToolbarButton label="插入文本" icon={Type} onClick={() => editor.insertText()} />
        <ToolbarButton
          label="插入矩形"
          icon={RectangleHorizontal}
          onClick={() => editor.insertShape("rect", { name: "矩形" })}
        />
        <ToolbarButton
          label="插入圆形"
          icon={Circle}
          onClick={() =>
            editor.insertShape("ellipse", {
              width: 110,
              left: (editor.presentation.size.width - 110) / 2,
              name: "圆形",
            })
          }
        />
        <ImagePicker editor={editor} />
      </div>
      <select
        className="field disabled:opacity-50"
        disabled={!multi}
        aria-label="对齐"
        value=""
        onChange={(e) => {
          const action = actions.find(([key]) => key === e.target.value);
          if (action) editor.alignElements(action[0]);
        }}
      >
        <option value="" disabled>
          对齐
        </option>
        {actions.map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
      <ToolbarButton label="组合" icon={Group} disabled={!multi} onClick={editor.groupSelected} />
      <ToolbarButton
        label="取消组合"
        icon={Ungroup}
        disabled={
          editor.selectedElements.length !== 1 ||
          editor.selectedElements[0].type !== "group" ||
          editor.selectedElements[0].locked
        }
        onClick={() => editor.ungroup()}
      />
      <span className="ml-auto text-xs text-secondary">Shift 多选 · 双击编辑文字</span>
    </div>
  );
}
