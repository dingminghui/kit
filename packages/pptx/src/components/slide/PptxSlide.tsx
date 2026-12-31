import type { CSSProperties } from "react";
import { useMemo } from "react";
import { usePptxFontStyle } from "../../hooks/usePptxFontStyle.js";
import type { PptxFontMap, PptxSize, PptxSlideData } from "../../types.js";
import { fillStyle } from "../../utils/fill.js";
import { buildFontMapCss, resolveFontFamily } from "../../utils/fonts.js";
import { ElementList } from "./PptxElementRenderer.js";

export interface PptxSlideProps {
  scale?: number;
  className?: string;
  style?: CSSProperties;
  slide: PptxSlideData;
  size: PptxSize;
  themeColors?: string[];
  slideNumber?: number;
  interactive?: boolean;
  editingId?: string | null;
  visibleElementIds?: ReadonlySet<string>;
  enteringElementIds?: ReadonlySet<string>;
  fontMap?: PptxFontMap;
}

export const slideTypography = {
  color: "black",
  fontFamily: "Calibri, Arial, sans-serif",
  fontSize: 12,
  lineHeight: 1.2,
};

const emptyColors: string[] = [];

export function PptxSlide({
  slide,
  size,
  themeColors = emptyColors,
  slideNumber,
  interactive = true,
  editingId,
  visibleElementIds,
  enteringElementIds,
  fontMap,
  scale = 1,
  className,
  style,
}: PptxSlideProps) {
  const fontCss = useMemo(() => buildFontMapCss(fontMap), [fontMap]);
  usePptxFontStyle(fontCss);
  const fontFamily = useMemo(
    () => resolveFontFamily(slideTypography.fontFamily, fontMap),
    [fontMap],
  );
  return (
    <div
      className={className}
      style={{
        position: "relative",
        overflow: "clip",
        flexShrink: 0,
        width: size.width * scale,
        height: size.height * scale,
        ...style,
      }}
      data-pptx-slide={slideNumber ?? 1}
      data-scale={scale}
      data-pptx-slide-id={slide.slideId}
      inert={!interactive}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          transformOrigin: "top left",
          transform: `scale(${scale})`,
          isolation: "isolate",
          width: size.width,
          height: size.height,
          backgroundColor: "white",
          ...slideTypography,
          fontFamily,
          pointerEvents: interactive ? undefined : "none",
          userSelect: interactive ? undefined : "none",
        }}
      >
        <div style={{ position: "absolute", inset: 0, ...fillStyle(slide.fill) }} />
        <ElementList
          editingId={editingId}
          elements={[...slide.layoutElements, ...slide.elements]}
          fontFamily={fontFamily}
          themeColors={themeColors}
          visibleElementIds={visibleElementIds}
          enteringElementIds={enteringElementIds}
        />
      </div>
    </div>
  );
}
