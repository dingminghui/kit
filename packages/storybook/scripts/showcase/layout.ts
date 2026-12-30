import type pptxgen from "pptxgenjs";

export const ink = "102941",
  teal = "007D79",
  coral = "D9523D",
  paper = "F4F8F7",
  white = "FFFFFF";
export const font = "Arial";
export const shadow: pptxgen.ShadowProps = {
  type: "outer",
  angle: 60,
  blur: 7,
  offset: 4,
  color: ink,
  opacity: 0.24,
};

export function text(
  slide: pptxgen.Slide,
  value: string | pptxgen.TextProps[],
  x: number,
  y: number,
  w: number,
  h: number,
  fontSize: number,
  options: pptxgen.TextPropsOptions = {},
) {
  slide.addText(value, {
    x,
    y,
    w,
    h,
    fontSize,
    fontFace: font,
    color: ink,
    margin: 0,
    paraSpaceAfter: 0,
    valign: "middle",
    ...options,
  });
}
export function heading(slide: pptxgen.Slide, title: string, detail: string) {
  slide.background = { color: paper };
  text(slide, title, 0.63, 0.3, 12, 0.62, 31, { bold: true, objectName: "Title" });
  text(slide, detail, 0.65, 1.03, 12, 0.38, 15, { color: teal, objectName: "Subtitle" });
}
export function label(slide: pptxgen.Slide, value: string, x: number, y: number, w: number) {
  text(slide, value, x, y, w, 0.38, 14, { align: "center", bold: true });
}
export function block(
  slide: pptxgen.Slide,
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  options: pptxgen.ShapeProps = {},
  kind: pptxgen.SHAPE_NAME = "rect",
) {
  slide.addShape(kind, {
    x,
    y,
    w,
    h,
    objectName: name,
    fill: { color },
    line: { type: "none" },
    ...options,
  });
}
