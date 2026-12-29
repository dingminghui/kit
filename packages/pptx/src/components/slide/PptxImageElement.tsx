import type { Image } from "pptxtojson";
import { useId } from "react";
import { imageSource } from "../../utils/fill.js";
import { clamp } from "../../utils/source.js";

function radius(geom: string) {
  if (geom === "ellipse") return "50%";
  if (geom === "roundRect") return "16%";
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
