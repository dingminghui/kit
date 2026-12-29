import { useCallback, useRef, useState } from "react";
import type { PptxEditorController, PptxSlideData } from "../types.js";
import type { PptxStreamState, StreamSseEvent } from "../utils/stream.js";
import { createStreamState, reduceStreamEvent } from "../utils/stream.js";
import { useLatest } from "./useLatest.js";

type EventOf<T extends StreamSseEvent["type"]> = Extract<StreamSseEvent, { type: T }>;
export interface UsePptxStreamOptions {
  editor?: Pick<PptxEditorController, "appendStreamSlide" | "loadPresentation">;
  onEvent?: (event: StreamSseEvent, state: PptxStreamState) => void;
  onSlideReady?: (slide: PptxSlideData, index: number, event: EventOf<"slide_ready">) => void;
  onSlideError?: (index: number, message: string, event: EventOf<"slide_error">) => void;
  onComplete?: (event: EventOf<"complete">, state: PptxStreamState) => void;
  onError?: (message: string, event: EventOf<"error">) => void;
}

export function usePptxStream(options: UsePptxStreamOptions = {}) {
  const callbacks = useLatest(options);
  const [state, setState] = useState(createStreamState);
  const current = useRef(state);
  const reset = useCallback(() => {
    current.current = createStreamState();
    setState(current.current);
  }, []);
  const pushEvent = useCallback(
    (event: StreamSseEvent) => {
      const prev = current.current;
      const next = reduceStreamEvent(prev, event);
      const cb = callbacks.current;
      current.current = next;
      setState(next);
      cb.onEvent?.(event, next);
      if (prev === next) return;
      switch (event.type) {
        case "init":
          if (next.presentation) cb.editor?.loadPresentation(next.presentation);
          break;
        case "slide_ready": {
          const index = next.readySlideIds.indexOf(event.slide.slideId);
          const slide = next.presentation?.slides[index];
          if (!slide) break;
          cb.editor?.appendStreamSlide(slide, { index });
          cb.onSlideReady?.(slide, event.index, event);
          break;
        }
        case "slide_error":
          cb.onSlideError?.(event.index, event.message, event);
          break;
        case "complete":
          cb.onComplete?.(event, next);
          break;
        case "error":
          cb.onError?.(event.message, event);
          break;
      }
    },
    [callbacks],
  );
  return { ...state, state, pushEvent, reset };
}
