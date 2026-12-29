import type { KeyboardEvent, RefObject } from "react";
import { useCallback } from "react";

interface ViewerKeysOptions {
  numSlides: number;
  searchInput: RefObject<HTMLInputElement | null>;
  openSearch: () => void;
  goPrev: () => void;
  goNext: () => void;
  navigate: (slide: number) => void;
}

export function usePptxViewerKeys({
  numSlides,
  searchInput,
  openSearch,
  goPrev,
  goNext,
  navigate,
}: ViewerKeysOptions) {
  return useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.defaultPrevented || event.nativeEvent.isComposing) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
        event.preventDefault();
        openSearch();
        searchInput.current?.focus();
        searchInput.current?.select();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest(
            'input,textarea,select,video,audio,[contenteditable]:not([contenteditable="false"])',
          ))
      ) {
        return;
      }
      switch (event.key) {
        case "ArrowLeft":
        case "PageUp":
          goPrev();
          break;
        case "ArrowRight":
        case "PageDown":
          goNext();
          break;
        case "Home":
          navigate(1);
          break;
        case "End":
          navigate(numSlides);
          break;
        default:
          return;
      }
      event.preventDefault();
    },
    [goNext, goPrev, navigate, numSlides, openSearch, searchInput],
  );
}
