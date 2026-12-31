import type { EditableChartType, ShapeKind } from "@kit/pptx";
import {
  ArrowRight,
  ChartArea,
  ChartColumn,
  ChartLine,
  ChartPie,
  ChartScatter,
  Circle,
  CircleDot,
  Donut,
  ImagePlus,
  RectangleHorizontal,
  SquareRoundCorner,
  Table2,
  Triangle,
  Type,
} from "lucide-react";
import { useId, useRef, useState } from "react";
import { ToolbarButton } from "../../../../../components/ui/ToolbarButton.js";
import type { EditorProps } from "../Toolbar.js";

const shapes: readonly { kind: ShapeKind; label: string; icon: typeof Circle }[] = [
  { kind: "rect", label: "插入矩形", icon: RectangleHorizontal },
  { kind: "roundRect", label: "插入圆角矩形", icon: SquareRoundCorner },
  { kind: "ellipse", label: "插入圆形", icon: Circle },
  { kind: "triangle", label: "插入三角形", icon: Triangle },
  { kind: "rightArrow", label: "插入右箭头", icon: ArrowRight },
];

const charts: readonly { type: EditableChartType; label: string; icon: typeof Circle }[] = [
  { type: "barChart", label: "柱状图", icon: ChartColumn },
  { type: "lineChart", label: "折线图", icon: ChartLine },
  { type: "pieChart", label: "饼图", icon: ChartPie },
  { type: "doughnutChart", label: "环形图", icon: Donut },
  { type: "areaChart", label: "面积图", icon: ChartArea },
  { type: "scatterChart", label: "散点图", icon: ChartScatter },
  { type: "bubbleChart", label: "气泡图", icon: CircleDot },
];

function ChartPicker({ editor }: EditorProps) {
  const id = useId();
  const popup = useRef<HTMLDivElement>(null);
  return (
    <>
      <ToolbarButton
        label="插入图表"
        icon={ChartColumn}
        popoverTarget={id}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          if (!popup.current) return;
          popup.current.style.left =
            Math.max(4, Math.min(rect.left, window.innerWidth - 196)) + "px";
          popup.current.style.top =
            Math.max(4, Math.min(rect.bottom + 4, window.innerHeight - 160)) + "px";
        }}
      />
      <div
        id={id}
        ref={popup}
        popover="auto"
        aria-label="图表类型"
        className="fixed inset-auto m-0 w-48 rounded-lg border border-border bg-card p-1.5 text-foreground shadow-lg"
      >
        <div className="grid grid-cols-2 gap-1">
          {charts.map(({ type, label, icon }) => (
            <ToolbarButton
              key={type}
              label={"插入" + label}
              icon={icon}
              onClick={() => {
                popup.current?.hidePopover();
                editor.insertChart(type, { name: label });
              }}
            >
              {label}
            </ToolbarButton>
          ))}
        </div>
      </div>
    </>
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
      <ChartPicker editor={editor} />
      <ImagePicker editor={editor} />
    </div>
  );
}
