import { useEffect, useRef } from "react";
import type { PptxFontOptions } from "../types.js";
import { detectMissingFonts } from "../utils/fonts.js";
import { useLatest } from "./useLatest.js";

export function usePptxFonts(usedFonts: readonly string[] | undefined, options: PptxFontOptions) {
  const { fontMap } = options;
  const onMissing = useLatest(options.onMissingFonts);
  const lastReported = useRef<string | null>(null);
  const fontsKey = usedFonts?.join("\0") ?? "";
  const mapKey = fontMap ? JSON.stringify(fontMap) : "";

  useEffect(() => {
    if (!usedFonts?.length) return;
    if (typeof document === "undefined" || typeof document.fonts?.check !== "function") return;

    let cancelled = false;
    const report = () => {
      if (cancelled) return;
      const missing = detectMissingFonts(usedFonts, fontMap);
      const signature = `${fontsKey}|${mapKey}|${missing.join("\0")}`;
      if (lastReported.current === signature) return;
      lastReported.current = signature;
      onMissing.current?.(missing);
    };

    report();
    const ready = document.fonts.ready;
    if (ready && typeof ready.then === "function") {
      void ready.then(report);
    }
    return () => {
      cancelled = true;
    };
  }, [usedFonts, fontMap, fontsKey, mapKey, onMissing]);
}
