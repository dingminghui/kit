import type { Element } from "pptxtojson";
import { safeLink } from "../../utils/sanitize.js";
import { PptxChartElement } from "./PptxChartElement.js";
import { PptxImageElement } from "./PptxImageElement.js";
import { PptxMediaElement } from "./PptxMediaElement.js";
import { PptxShapeElement } from "./PptxShapeElement.js";
import { PptxTableElement } from "./PptxTableElement.js";
import { PptxTextElement } from "./PptxTextElement.js";

interface ElementProps {
  element: Element;
  themeColors: string[];
}

export function ElementList({
  elements,
  themeColors,
}: {
  elements: Element[];
  themeColors: string[];
}) {
  return [...elements]
    .sort((a, b) => a.order - b.order)
    .map((element, index) => (
      <PptxElementRenderer
        key={`${element.id}-${index}`}
        element={element}
        themeColors={themeColors}
      />
    ));
}

function ElementContent({ element, themeColors }: ElementProps) {
  switch (element.type) {
    case "group":
      return <ElementList elements={element.elements} themeColors={themeColors} />;
    case "shape":
      return <PptxShapeElement element={element} />;
    case "text":
      return <PptxTextElement element={element} />;
    case "image":
      return <PptxImageElement element={element} />;
    case "table":
      return <PptxTableElement element={element} />;
    case "chart":
      return <PptxChartElement element={element} themeColors={themeColors} />;
    case "diagram":
      return (
        <PptxMediaElement element={element}>
          <ElementList elements={element.elements} themeColors={themeColors} />
        </PptxMediaElement>
      );
    default:
      return <PptxMediaElement element={element} />;
  }
}

export function PptxElementRenderer({ element, themeColors }: ElementProps) {
  const { left, top, width, height } = element;
  const angle = "rotate" in element ? element.rotate : 0;
  const flipX = "isFlipH" in element && element.isFlipH ? -1 : 1;
  const flipY = "isFlipV" in element && element.isFlipV ? -1 : 1;
  const link = "link" in element && safeLink(element.link);
  return (
    <div
      className="absolute"
      style={{
        left,
        top,
        width,
        height,
        transform: `rotate(${angle}deg) scale(${flipX},${flipY})`,
      }}
    >
      <ElementContent element={element} themeColors={themeColors} />
      {link && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="打开外部链接"
          className="absolute inset-0"
        />
      )}
    </div>
  );
}
