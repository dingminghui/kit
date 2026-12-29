import type { ShapeKind } from "@kit/pptx";
import {
  ArrowRight,
  Circle,
  ImagePlus,
  RectangleHorizontal,
  SquareRoundCorner,
  Table2,
  Triangle,
  Type,
} from "lucide-react";
import { useRef, useState } from "react";
import { ToolbarButton } from "../../../../../components/ui/ToolbarButton.js";
import type { EditorProps } from "../Toolbar.js";

const shapes: readonly { kind: ShapeKind; label: string; icon: typeof Circle }[] = [
  { kind: "rect", label: "插入矩形", icon: RectangleHorizontal },
  { kind: "roundRect", label: "插入圆角矩形", icon: SquareRoundCorner },
  { kind: "ellipse", label: "插入圆形", icon: Circle },
  { kind: "triangle", label: "插入三角形", icon: Triangle },
  { kind: "rightArrow", label: "插入右箭头", icon: ArrowRight },
];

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
      {error && (
        <span role="alert" className="text-xs text-danger">
          图片无法读取
        </span>
      )}
    </>
  );
}

export function InsertTools({ editor }: EditorProps) {
  return (
    <div className="cluster border-x border-border px-2">
      <ToolbarButton label="插入文本" icon={Type} onClick={() => editor.insertText()} />
      {shapes.map(({ kind, label, icon }) => (
        <ToolbarButton
          key={kind}
          label={label}
          icon={icon}
          onClick={() => {
            if (kind === "ellipse") {
              editor.insertShape("ellipse", {
                width: 110,
                left: (editor.presentation.size.width - 110) / 2,
                name: "圆形",
              });
              return;
            }
            editor.insertShape(kind, { name: label.slice(2) });
          }}
        />
      ))}
      <ToolbarButton
        label="插入表格"
        icon={Table2}
        onClick={() => editor.insertTable(3, 3, { name: "表格" })}
      />
      <ImagePicker editor={editor} />
    </div>
  );
}
