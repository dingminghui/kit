import { memo } from "react";
import type { PptxElement as Element } from "../../types.js";
import { safeLink } from "../../utils/sanitize.js";
import { PptxChartElement } from "./PptxChartElement.js";
import { PptxImageElement } from "./PptxImageElement.js";
import { PptxMathElement } from "./PptxMathElement.js";
import { PptxMediaElement } from "./PptxMediaElement.js";
import { PptxShapeElement } from "./PptxShapeElement.js";
import { PptxTableElement } from "./PptxTableElement.js";
import { PptxTextElement } from "./PptxTextElement.js";

function uidOf(element: Element) {
  if ("uid" in element && typeof element.uid === "string") return element.uid;
}

interface ElementProps {
  editingId?: string | null;
  element: Element;
  fontFamily?: string;
  themeColors: string[];
  entering?: boolean;
}

export function ElementList({
  elements,
  editingId,
  fontFamily,
  themeColors,
  visibleElementIds,
  enteringElementIds,
}: {
  elements: Element[];
  editingId?: string | null;
  fontFamily?: string;
  themeColors: string[];
  visibleElementIds?: ReadonlySet<string>;
  enteringElementIds?: ReadonlySet<string>;
}) {
  return [...elements]
    .sort((a, b) => a.order - b.order)
    .filter((element) => {
      if (!visibleElementIds) return true;
      const uid = uidOf(element);
      return !uid || visibleElementIds.has(uid);
    })
    .map((element, index) => {
      const uid = uidOf(element);
      return (
        <PptxElementRenderer
          editingId={editingId}
          key={uid ?? `${element.id}-${index}`}
          element={element}
          fontFamily={fontFamily}
          themeColors={themeColors}
          entering={Boolean(uid && enteringElementIds?.has(uid))}
        />
      );
    });
}

function ElementContent({
  element,
  fontFamily,
  themeColors,
  editingId,
  editing,
}: ElementProps & { editing: boolean }) {
  switch (element.type) {
    case "group":
      return (
        <ElementList
          editingId={editingId}
          elements={element.elements}
          fontFamily={fontFamily}
          themeColors={themeColors}
        />
      );
    case "shape":
      return <PptxShapeElement element={element} editing={editing} />;
    case "text":
      return <PptxTextElement element={element} editing={editing} />;
    case "image":
      return <PptxImageElement element={element} />;
    case "table": {
      const uid = uidOf(element);
      const prefix = uid ? `${uid}#` : "";
      const editingCellKey =
        prefix && editingId?.startsWith(prefix) ? editingId.slice(prefix.length) : null;
      return <PptxTableElement element={element} editingCellKey={editingCellKey} />;
    }
    case "chart":
      return (
        <PptxChartElement element={element} fontFamily={fontFamily} themeColors={themeColors} />
      );
    case "math":
      return <PptxMathElement element={element} />;
    case "diagram":
      return (
        <PptxMediaElement element={element}>
          <ElementList
            editingId={editingId}
            elements={element.elements}
            fontFamily={fontFamily}
            themeColors={themeColors}
          />
        </PptxMediaElement>
      );
    default:
      return <PptxMediaElement element={element} />;
  }
}

export const PptxElementRenderer = memo(function PptxElementRenderer({
  element,
  editingId,
  fontFamily,
  themeColors,
  entering,
}: ElementProps) {
  const editing = !!editingId && editingId === uidOf(element);
  const { left, top, width, height } = element;
  const angle = "rotate" in element ? element.rotate : 0;
  // 形状和文本框在 PowerPoint 中翻转只作用于几何图形，不镜像内部文字，翻转交由对应组件内部处理。
  const flipOuter = element.type !== "shape" && element.type !== "text";
  const flipX = flipOuter && "isFlipH" in element && element.isFlipH ? -1 : 1;
  const flipY = flipOuter && "isFlipV" in element && element.isFlipV ? -1 : 1;
  const link = "link" in element && safeLink(element.link);
  return (
    <div
      data-pptx-element={uidOf(element) ?? element.id}
      data-editing={editing || undefined}
      data-pptx-entering={entering || undefined}
      style={{
        position: "absolute",
        left,
        top,
        width,
        height,
        transform: `rotate(${angle}deg) scale(${flipX},${flipY})`,
      }}
    >
      <ElementContent
        editing={editing}
        editingId={editingId}
        element={element}
        fontFamily={fontFamily}
        themeColors={themeColors}
      />
      {link && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="打开外部链接"
          style={{ position: "absolute", inset: 0 }}
        />
      )}
    </div>
  );
});
