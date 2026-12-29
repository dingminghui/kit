import type { LineEnd, Shape } from "pptxtojson";
import { useId } from "react";
import { svgFill } from "../../utils/fill.js";
import { RichText, shadowStyle } from "./PptxTextElement.js";

function fallbackPath({ shapType, width: w, height: h }: Shape) {
  const r = Math.min(w, h) / 6;
  switch (shapType) {
    case "roundRect":
      return `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`;
    case "ellipse":
      return `M0 ${h / 2}a${w / 2} ${h / 2} 0 1 0 ${w} 0a${w / 2} ${h / 2} 0 1 0 ${-w} 0Z`;
    case "triangle":
      return `M${w / 2} 0L${w} ${h}H0Z`;
    case "rtTriangle":
      return `M0 0L${w} ${h}H0Z`;
    case "diamond":
      return `M${w / 2} 0L${w} ${h / 2} ${w / 2} ${h} 0 ${h / 2}Z`;
    case "line":
    case "straightConnector1":
      return `M0 0L${w} ${h}`;
    case "rightArrow":
      return `M0 ${h / 4}H${w * 0.6}V0L${w} ${h / 2} ${w * 0.6} ${h}V${h * 0.75}H0Z`;
    default:
      return `M0 0H${w}V${h}H0Z`;
  }
}

function PaintDefinition({ id, paint }: { id: string; paint: ReturnType<typeof svgFill> }) {
  if (paint.type === "color") return null;
  if (paint.type === "image")
    return (
      <pattern id={id} width="1" height="1" patternContentUnits="objectBoundingBox">
        <image
          width="1"
          height="1"
          href={paint.href}
          opacity={paint.opacity}
          preserveAspectRatio="none"
        />
      </pattern>
    );
  if (paint.type === "pattern")
    return (
      <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill={paint.backgroundColor} />
        <path d={paint.path} fill="none" stroke={paint.foregroundColor} />
      </pattern>
    );
  const stops = paint.stops.map(({ offset, color }, index) => (
    <stop key={index} offset={`${offset}%`} stopColor={color} />
  ));
  if (paint.type === "radial")
    return (
      <radialGradient id={id} r="70.71%">
        {stops}
      </radialGradient>
    );
  return (
    <linearGradient id={id} x1={paint.x1} y1={paint.y1} x2={paint.x2} y2={paint.y2}>
      {stops}
    </linearGradient>
  );
}

const markerPaths = {
  triangle: "M0 0L10 5 0 10Z",
  stealth: "M0 0L10 5 0 10 3 5Z",
  diamond: "M0 5L5 0 10 5 5 10Z",
  oval: "M0 5a5 5 0 1 0 10 0a5 5 0 1 0 -10 0",
  arrow: "M1 1L9 5 1 9",
};
const markerSizes = { sm: 2, med: 3, lg: 5 };

function ArrowMarker({ id, end, color }: { id: string; end?: LineEnd; color: string }) {
  if (!end || end.type === "none") return null;
  const open = end.type === "arrow";
  return (
    <marker
      id={id}
      orient="auto-start-reverse"
      viewBox="0 0 10 10"
      refX="9"
      refY="5"
      markerWidth={markerSizes[end.length ?? "med"]}
      markerHeight={markerSizes[end.width ?? "med"]}
      preserveAspectRatio="none"
    >
      <path
        d={markerPaths[end.type]}
        fill={open ? "none" : color}
        stroke={open ? color : "none"}
        strokeWidth="2"
      />
    </marker>
  );
}

function dashArray(shape: Shape) {
  if (shape.borderStrokeDasharray && shape.borderStrokeDasharray !== "0")
    return shape.borderStrokeDasharray;
  if (shape.borderType === "dashed") return "5 3";
  if (shape.borderType === "dotted") return "1 2";
}

export function isValidSvgPath(path?: string) {
  if (!path || !path.trim()) return false;
  return !/\b(?:NaN|Infinity)\b/i.test(path);
}

export function PptxShapeElement({ element, editing }: { element: Shape; editing?: boolean }) {
  const id = useId();
  const { width, height, headEnd, tailEnd, shadow, borderColor, path, isFlipH, isFlipV } = element;
  const validPath = isValidSvgPath(path) ? path : undefined;
  const box = validPath && element.pathViewBox;
  const paint = svgFill(element.fill);
  const fill = paint.type === "color" ? paint.color : `url(#${id})`;
  const flipTransform =
    isFlipH || isFlipV ? `scale(${isFlipH ? -1 : 1},${isFlipV ? -1 : 1})` : undefined;
  // 直线的包围盒可能某一边为零，此时不能设置零宽高的 viewBox。
  const viewBox =
    box && box.width > 0 && box.height > 0
      ? `${box.x} ${box.y} ${box.width} ${box.height}`
      : undefined;
  return (
    <>
      <svg
        width={width || 1}
        height={height || 1}
        viewBox={viewBox}
        preserveAspectRatio="none"
        aria-hidden="true"
        style={{
          position: "absolute",
          overflow: "visible",
          transform: flipTransform,
          filter: shadow && `drop-shadow(${shadowStyle(shadow)})`,
        }}
      >
        <defs>
          <PaintDefinition id={id} paint={paint} />
          <ArrowMarker id={id + "-head"} end={headEnd} color={borderColor} />
          <ArrowMarker id={id + "-tail"} end={tailEnd} color={borderColor} />
        </defs>
        <path
          d={validPath || fallbackPath(element)}
          fill={element.strokeOnly ? "none" : fill}
          stroke={borderColor}
          strokeWidth={element.borderWidth}
          strokeLinecap="butt"
          strokeMiterlimit={8}
          strokeDasharray={dashArray(element)}
          vectorEffect="non-scaling-stroke"
          markerStart={headEnd && headEnd.type !== "none" ? `url(#${id}-head)` : undefined}
          markerEnd={tailEnd && tailEnd.type !== "none" ? `url(#${id}-tail)` : undefined}
        />
      </svg>
      {!editing && <RichText element={element} />}
    </>
  );
}
