import type { Image } from "pptxtojson";
import { useId } from "react";
import { imageSource } from "../../utils/fill.js";
import { clamp } from "../../utils/source.js";

const imageClipPaths: Record<string, string> = {
  triangle: "polygon(50% 0%, 0% 100%, 100% 100%)",
  rtTriangle: "polygon(0% 0%, 0% 100%, 100% 100%)",
  diamond: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
  parallelogram: "polygon(25% 0%, 100% 0%, 75% 100%, 0% 100%)",
  trapezoid: "polygon(20% 0%, 80% 0%, 100% 100%, 0% 100%)",
  pentagon: "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)",
  homePlate: "polygon(0% 0%, 75% 0%, 100% 50%, 75% 100%, 0% 100%)",
  hexagon: "polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)",
  octagon: "polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)",
  chevron: "polygon(0% 0%, 75% 0%, 100% 50%, 75% 100%, 0% 100%, 25% 50%)",
  rightArrow: "polygon(0% 25%, 60% 25%, 60% 0%, 100% 50%, 60% 100%, 60% 75%, 0% 75%)",
  round1Rect: "inset(0 round 0 16% 0 0)",
  round2SameRect: "inset(0 round 16% 16% 0 0)",
  round2DiagRect: "inset(0 round 16% 0 16% 0)",
  snip1Rect: "polygon(0% 0%, 84% 0%, 100% 16%, 100% 100%, 0% 100%)",
  snip2SameRect: "polygon(16% 0%, 84% 0%, 100% 16%, 100% 100%, 0% 100%, 0% 16%)",
  snip2DiagRect: "polygon(16% 0%, 100% 0%, 100% 84%, 84% 100%, 0% 100%, 0% 16%)",
};

function radius(geom: string) {
  if (geom === "ellipse") return "50%";
  if (geom === "roundRect") return "16%";
}

export function imageClipPath(geom?: string) {
  if (!geom) return undefined;
  return imageClipPaths[geom];
}

function imageFilter(filters: Image["filters"], id: string) {
  if (!filters) return;
  const {
    brightness = 0,
    contrast = 0,
    saturation = 1,
    sharpen,
    colorTemperature = 6500,
  } = filters;
  const effects = [
    `brightness(${1 + brightness})`,
    `contrast(${1 + contrast})`,
    `saturate(${saturation})`,
  ];
  if (colorTemperature !== 6500) {
    effects.push(`sepia(${clamp(Math.abs(colorTemperature - 6500) / 10000, 0, 1)})`);
    if (colorTemperature > 6500) effects.push("hue-rotate(180deg)");
  }
  if (sharpen) effects.push(`url(#${id})`);
  return effects.join(" ");
}

export function PptxImageElement({ element }: { element: Image }) {
  const id = useId();
  const { l = 0, t = 0, r = 0, b = 0 } = element.rect ?? {};
  const w = 100 - l - r;
  const h = 100 - t - b;
  const src = imageSource(element.blob, element.base64);
  const k = element.filters?.sharpen;
  if (!src || w <= 0 || h <= 0) return null;
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        boxSizing: "border-box",
        borderRadius: radius(element.geom),
        clipPath: imageClipPath(element.geom),
        borderWidth: element.borderWidth,
        borderColor: element.borderColor,
        borderStyle: element.borderType,
      }}
    >
      {k ? (
        <svg style={{ position: "absolute", width: 0, height: 0 }} aria-hidden="true">
          <defs>
            <filter id={id}>
              <feConvolveMatrix
                order="3"
                kernelMatrix={`0 ${-k} 0 ${-k} ${1 + 4 * k} ${-k} 0 ${-k} 0`}
                preserveAlpha="true"
              />
            </filter>
          </defs>
        </svg>
      ) : null}
      <img
        alt="幻灯片图片"
        draggable={false}
        src={src}
        style={{
          position: "absolute",
          maxWidth: "none",
          left: `${(-100 * l) / w}%`,
          top: `${(-100 * t) / h}%`,
          width: `${10000 / w}%`,
          height: `${10000 / h}%`,
          opacity: element.opacity,
          filter: imageFilter(element.filters, id),
        }}
      />
    </div>
  );
}
