import type { Audio, Diagram, Video } from "pptxtojson";
import type { ReactNode } from "react";
import type { PptxElementMeta } from "../../types.js";
import { imageSource } from "../../utils/fill.js";

interface MediaProps {
  element: (Audio | Video | Diagram) & PptxElementMeta;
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
  if (!element.blob?.startsWith("blob:")) {
    return <div data-pptx-unsupported="media" role="img" aria-label="媒体不可用" />;
  }
  if (element.type === "video")
    return (
      <video
        controls
        preload="metadata"
        poster={imageSource(element.posterBlob)}
        aria-label="幻灯片视频"
        style={{ width: "100%", height: "100%" }}
        src={element.blob}
      >
        <track kind="captions" />
      </video>
    );
  return (
    <audio
      controls
      preload="none"
      aria-label="幻灯片音频"
      style={{ width: "100%", height: "100%" }}
      src={element.blob}
    >
      <track kind="captions" />
    </audio>
  );
}
