import { memo } from "react";
import type { PptxElement as Element } from "../../types.js";
import { safeLink } from "../../utils/sanitize.js";
import { PptxChartElement } from "./PptxChartElement.js";
import { PptxImageElement } from "./PptxImageElement.js";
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
  themeColors: string[];
}

export function ElementList({
  elements,
  editingId,
  themeColors,
}: {
  elements: Element[];
  editingId?: string | null;
  themeColors: string[];
}) {
  return [...elements]
    .sort((a, b) => a.order - b.order)
    .map((element, index) => (
      <PptxElementRenderer
        editingId={editingId}
        key={uidOf(element) ?? `${element.id}-${index}`}
        element={element}
        themeColors={themeColors}
      />
    ));
}

function ElementContent({
  element,
  themeColors,
  editingId,
  editing,
}: ElementProps & { editing: boolean }) {
  switch (element.type) {
    case "group":
      return (
        <ElementList editingId={editingId} elements={element.elements} themeColors={themeColors} />
      );
    case "shape":
      return <PptxShapeElement element={element} editing={editing} />;
    case "text":
      return <PptxTextElement element={element} editing={editing} />;
    case "image":
      return <PptxImageElement element={element} />;
    case "table":
      return <PptxTableElement element={element} />;
    case "chart":
      return <PptxChartElement element={element} themeColors={themeColors} />;
    case "diagram":
      return (
        <PptxMediaElement element={element}>
          <ElementList
            editingId={editingId}
            elements={element.elements}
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
  themeColors,
}: ElementProps) {
  const editing = !!editingId && editingId === uidOf(element);
  const { left, top, width, height } = element;
  const angle = "rotate" in element ? element.rotate : 0;
  const flipX = "isFlipH" in element && element.isFlipH ? -1 : 1;
  const flipY = "isFlipV" in element && element.isFlipV ? -1 : 1;
  const link = "link" in element && safeLink(element.link);
  return (
    <div
      data-pptx-element={uidOf(element) ?? element.id}
      data-editing={editing || undefined}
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
