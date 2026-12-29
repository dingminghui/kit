import type { Audio, Diagram, Math, Video } from "pptxtojson";
import type { ReactNode } from "react";
import { imageSource } from "../../utils/fill.js";

interface MediaProps {
  element: Audio | Video | Math | Diagram;
  children?: ReactNode;
}

export function PptxMediaElement({ element, children }: MediaProps) {
  if (element.type === "diagram") {
    if (element.elements.length) return children;
    return (
      <div data-pptx-text="" style={{ whiteSpace: "pre-wrap" }}>
        {element.textList.join("\n")}
      </div>
    );
  }
  if (element.type === "math") {
    const src = imageSource(element.picBlob, element.picBase64);
    const text = element.text || element.latex;
    if (src)
      return (
        <img
          data-pptx-text={text}
          style={{ width: "100%", height: "100%", objectFit: "contain" }}
          src={src}
          alt={text || "公式"}
        />
      );
    return (
      <div
        data-pptx-text=""
        style={{ display: "grid", width: "100%", height: "100%", placeItems: "center" }}
      >
        {text}
      </div>
    );
  }
  if (!element.blob?.startsWith("blob:")) {
    return <div data-pptx-unsupported="media" role="img" aria-label="媒体不可用" />;
  }
  if (element.type === "video")
    return (
      <video
        controls
        preload="metadata"
        aria-label="幻灯片视频"
        style={{ width: "100%", height: "100%" }}
        src={element.blob}
      />
    );
  return (
    <audio
      controls
      preload="none"
      aria-label="幻灯片音频"
      style={{ width: "100%", height: "100%" }}
      src={element.blob}
    />
  );
}
