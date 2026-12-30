import type { Shadow, Shape, Text, TextDirection } from "pptxtojson";
import type { CSSProperties, ReactNode } from "react";
import { fillStyle } from "../../utils/fill.js";
import { detectNoWrapAlign, sanitizeHtml, TEXT_RENDER_SCALE } from "../../utils/sanitize.js";

export function shadowStyle(shadow: Shadow) {
  return `${shadow.h}px ${shadow.v}px ${Number(shadow.blur) || 0}px ${shadow.color}`;
}

function writingModeStyle(direction?: TextDirection): CSSProperties {
  if (!direction || direction === "horz") return {};
  const upright = direction === "wordArtVert" || direction === "wordArtVertRtl";
  return {
    writingMode:
      direction === "mongolianVert" || direction === "wordArtVert" ? "vertical-lr" : "vertical-rl",
    textOrientation: upright ? "upright" : "mixed",
  };
}

function alignment(value: string) {
  if (value === "mid") return "center";
  if (value === "down") return "flex-end";
  return "flex-start";
}

function resolveDirection(element: Text | Shape): TextDirection {
  if (element.textDirection) return element.textDirection;
  if (element.type === "text" && element.isVertical) return "eaVert";
  return "horz";
}

function scaleInset(value: number | undefined, renderScale: number) {
  if (value === undefined) return undefined;
  return value * renderScale;
}

export function resolveLineSpaceScale(autoFit?: Text["autoFit"] & { lineSpaceReduction?: number }) {
  if (autoFit?.type !== "text") return;
  const reduction = autoFit.lineSpaceReduction;
  if (typeof reduction === "number" && reduction > 0 && reduction < 100) {
    return 1 - reduction / 100;
  }
}

export function TextLayout({ element, children }: { element: Text | Shape; children: ReactNode }) {
  const { autoFit, textInset } = element;
  const direction = resolveDirection(element);
  const fitScale = autoFit?.type === "text" ? (autoFit.fontScale ?? 100) / 100 : 1;
  const isReadOnly = !children;
  const renderScale = isReadOnly ? TEXT_RENDER_SCALE : 1;
  // 禁用换行且居中/右对齐时，CSS 块级溢出会退化为向右溢出；改用 flex 锚点保持与 PowerPoint 一致的溢出方向。
  const noWrapAlign =
    !element.wrap && direction === "horz" ? detectNoWrapAlign(element.content) : undefined;
  const html = isReadOnly
    ? sanitizeHtml(element.content, element.wrap, {
        adjustLineHeight: true,
        lineSpaceScale: resolveLineSpaceScale(autoFit),
        lengthScale: renderScale,
        forRender: true,
      })
    : undefined;

  const contentNode = (
    <div
      data-pptx-text={isReadOnly ? "" : undefined}
      style={{
        flexShrink: 0,
        zoom: fitScale,
        width: noWrapAlign ? "max-content" : undefined,
        minWidth: noWrapAlign ? "100%" : undefined,
        overflowWrap: element.wrap ? "anywhere" : "normal",
        textWrap: element.wrap ? undefined : "nowrap",
      }}
      dangerouslySetInnerHTML={html === undefined ? undefined : { __html: html }}
    >
      {children}
    </div>
  );

  const layoutStyle: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    boxSizing: "border-box",
    paddingLeft: scaleInset(textInset?.l, renderScale),
    paddingRight: scaleInset(textInset?.r, renderScale),
    paddingTop: scaleInset(textInset?.t, renderScale),
    paddingBottom: scaleInset(textInset?.b, renderScale),
    justifyContent: alignment(element.vAlign),
    alignItems: noWrapAlign,
    ...writingModeStyle(direction),
  };

  if (!isReadOnly) {
    return (
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: direction === "vert270" ? "rotate(180deg)" : undefined,
          ...layoutStyle,
        }}
      >
        {contentNode}
      </div>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        transform: direction === "vert270" ? "rotate(180deg)" : undefined,
      }}
    >
      <div
        style={{
          width: `${renderScale * 100}%`,
          height: `${renderScale * 100}%`,
          transformOrigin: "top left",
          transform: `scale(${1 / renderScale})`,
          fontSize: `${renderScale * 100}%`,
          ...layoutStyle,
        }}
      >
        {contentNode}
      </div>
    </div>
  );
}

export function RichText({ element }: { element: Text | Shape }) {
  if (!element.content) return null;
  return <TextLayout element={element}>{null}</TextLayout>;
}

export function PptxTextElement({ element, editing }: { element: Text; editing?: boolean }) {
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        borderColor: element.borderColor,
        borderWidth: element.borderWidth,
        borderStyle: element.borderType,
        boxShadow: element.shadow && shadowStyle(element.shadow),
      }}
    >
      <div style={{ position: "absolute", inset: 0, ...fillStyle(element.fill) }} />
      {!editing && <RichText element={element} />}
    </div>
  );
}
