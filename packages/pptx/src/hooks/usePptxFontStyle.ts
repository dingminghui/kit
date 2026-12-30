import { useInsertionEffect } from "react";

const fontStyles = new Map<string, { element: HTMLStyleElement; count: number }>();

export function acquireFontMapStyle(css: string) {
  if (typeof document === "undefined" || !css.trim()) return () => {};

  let entry = fontStyles.get(css);
  if (!entry) {
    const element = document.createElement("style");
    element.setAttribute("data-pptx-font-map", "");
    element.textContent = css;
    document.head.appendChild(element);
    entry = { element, count: 0 };
    fontStyles.set(css, entry);
  }
  entry.count++;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    entry.count--;
    if (entry.count === 0) {
      entry.element.remove();
      fontStyles.delete(css);
    }
  };
}

export function usePptxFontStyle(fontCss: string) {
  useInsertionEffect(() => acquireFontMapStyle(fontCss), [fontCss]);
}
