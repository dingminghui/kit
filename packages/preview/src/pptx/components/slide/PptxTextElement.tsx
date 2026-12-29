import type { Shadow, Shape, Text, TextDirection } from "pptxtojson";
import type { CSSProperties } from "react";
import { fillStyle } from "../../utils/fill.js";
import { sanitizeHtml } from "../../utils/sanitize.js";

export function shadowStyle(shadow: Shadow) {
  return `${shadow.h}px ${shadow.v}px ${Number(shadow.blur) || 0}px ${shadow.color}`;
}

function directionStyle(direction?: TextDirection): CSSProperties {
  if (!direction || direction === "horz") return {};
  const upright = direction === "wordArtVert" || direction === "wordArtVertRtl";
  return {
    writingMode:
      direction === "mongolianVert" || direction === "wordArtVert" ? "vertical-lr" : "vertical-rl",
    textOrientation: upright ? "upright" : "mixed",
    transform: direction === "vert270" ? "rotate(180deg)" : undefined,
  };
}

function alignment(value: string) {
  if (value === "mid") return "center";
  if (value === "down") return "flex-end";
  return "flex-start";
}

export function RichText({ element }: { element: Text | Shape }) {
  const { content, autoFit, textInset, textDirection } = element;
  if (!content) return null;
  const direction =
    textDirection ?? (element.type === "text" && element.isVertical ? "eaVert" : "horz");
  const scale = autoFit?.type === "text" ? (autoFit.fontScale ?? 100) / 100 : 1;
  return (
    <div
      className="absolute inset-0 flex flex-col"
      style={{
        paddingLeft: textInset?.l,
        paddingRight: textInset?.r,
        paddingTop: textInset?.t,
        paddingBottom: textInset?.b,
        justifyContent: alignment(element.vAlign),
        ...directionStyle(direction),
      }}
    >
      <div
        data-pptx-text=""
        className="shrink-0"
        style={{
          zoom: scale,
          overflowWrap: element.wrap ? "anywhere" : "normal",
          textWrap: element.wrap ? undefined : "nowrap",
        }}
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(content, element.wrap) }}
      />
    </div>
  );
}

export function PptxTextElement({ element }: { element: Text }) {
  return (
    <div
      className="relative size-full"
      style={{
        borderColor: element.borderColor,
        borderWidth: element.borderWidth,
        borderStyle: element.borderType,
        boxShadow: element.shadow && shadowStyle(element.shadow),
      }}
    >
      <div className="absolute inset-0" style={fillStyle(element.fill)} />
      <RichText element={element} />
    </div>
  );
}
