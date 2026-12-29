import type { PptxSize, PptxSlideData } from "../../types.js";
import { fillStyle } from "../../utils/fill.js";
import { ElementList } from "./PptxElementRenderer.js";

interface PptxSlideProps {
  slide: PptxSlideData;
  size: PptxSize;
  themeColors?: string[];
  slideNumber?: number;
  interactive?: boolean;
  editingId?: string | null;
}

export const slideTypography = {
  color: "black",
  fontFamily: "Calibri, Arial, sans-serif",
  fontSize: 12,
  lineHeight: 1.2,
};

export function PptxSlide({
  slide,
  size,
  themeColors = [],
  slideNumber,
  interactive = true,
  editingId,
}: PptxSlideProps) {
  return (
    <div
      data-pptx-slide={slideNumber}
      data-pptx-slide-id={"slideId" in slide ? slide.slideId : undefined}
      inert={!interactive}
      className="relative isolate shrink-0 overflow-hidden [&_ol]:list-decimal [&_p]:m-0 [&_ul]:list-disc"
      style={{
        width: size.width,
        height: size.height,
        backgroundColor: "white",
        ...slideTypography,
        pointerEvents: interactive ? undefined : "none",
        userSelect: interactive ? undefined : "none",
      }}
    >
      <div className="absolute inset-0" style={fillStyle(slide.fill)} />
      <ElementList
        editingId={editingId}
        elements={[...slide.layoutElements, ...slide.elements]}
        themeColors={themeColors}
      />
    </div>
  );
}
