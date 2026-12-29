import { useEffect, useLayoutEffect, useState } from "react";
import type { ImageStatus, ImageViewerProps } from "../types.js";
import { imageUrl } from "../utils/source.js";
import { useLatest } from "./useLatest.js";

interface ImageData {
  url: string;
  naturalWidth: number;
  naturalHeight: number;
}
export function useImage(props: ImageViewerProps) {
  const { source } = props;
  const events = useLatest(props);
  const [attempt, setAttempt] = useState(0);
  const [image, setImage] = useState<ImageData>();
  const [status, setStatus] = useState<ImageStatus>("idle");
  useLayoutEffect(() => {
    setImage(undefined);
    function change(next: ImageStatus) {
      setStatus(next);
      events.current.onStatusChange?.(next);
    }
    change(source ? "loading" : "idle");
    events.current.onLoadProgress?.(undefined);
    if (!source) return;
    const loader = new Image();
    const url = imageUrl(source);
    loader.onload = () => {
      const { naturalWidth, naturalHeight } = loader;
      setImage({ url, naturalWidth, naturalHeight });
      setStatus("ready");
    };
    loader.onerror = () => {
      change("error");
      events.current.onLoadError?.(new Error("无法加载图片"));
    };
    loader.src = url;
    return () => {
      loader.onload = loader.onerror = null;
      if (typeof source !== "string") URL.revokeObjectURL(url);
    };
  }, [source, attempt, events]);
  useEffect(() => {
    if (!image) return;
    events.current.onLoadProgress?.(1);
    events.current.onStatusChange?.("ready");
    const { naturalWidth, naturalHeight } = image;
    events.current.onLoadSuccess?.({ naturalWidth, naturalHeight });
  }, [image, events]);
  return { image, status, reload: () => setAttempt((n) => n + 1) };
}
