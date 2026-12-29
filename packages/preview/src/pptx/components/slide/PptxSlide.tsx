import type { Slide } from "pptxtojson";
import type { PptxSize } from "../../types.js";
import { fillStyle } from "../../utils/fill.js";
import { ElementList } from "./PptxElementRenderer.js";

interface PptxSlideProps {
  slide: Slide;
  size: PptxSize;
  themeColors?: string[];
  slideNumber?: number;
  interactive?: boolean;
}

export function PptxSlide({
  slide,
  size,
  themeColors = [],
  slideNumber,
  interactive = true,
}: PptxSlideProps) {
  return (
    <div
      data-pptx-slide={slideNumber}
      inert={!interactive}
      className="relative isolate shrink-0 overflow-hidden [&_ol]:list-decimal [&_p]:m-0 [&_ul]:list-disc"
      style={{
        width: size.width,
        height: size.height,
        backgroundColor: "white",
        color: "black",
        fontFamily: "Calibri, Arial, sans-serif",
        fontSize: 12,
        lineHeight: 1.2,
        pointerEvents: interactive ? undefined : "none",
        userSelect: interactive ? undefined : "none",
      }}
    >
      <div className="absolute inset-0" style={fillStyle(slide.fill)} />
      <ElementList
        elements={[...slide.layoutElements, ...slide.elements]}
        themeColors={themeColors}
      />
    </div>
  );
}
