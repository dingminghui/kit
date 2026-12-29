import { clamp } from "./source.js";

export type PresenterKeyAction =
  { type: "next" } | { type: "prev" } | { type: "first" } | { type: "last" } | { type: "exit" };

export interface PresenterKeyInput {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}

export function resolvePresenterKeyAction(event: PresenterKeyInput): PresenterKeyAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  switch (event.key) {
    case "ArrowRight":
    case "ArrowDown":
    case "PageDown":
    case " ":
    case "Spacebar":
    case "Enter":
      return { type: "next" };
    case "ArrowLeft":
    case "ArrowUp":
    case "PageUp":
    case "Backspace":
      return { type: "prev" };
    case "Home":
      return { type: "first" };
    case "End":
      return { type: "last" };
    case "Escape":
      return { type: "exit" };
    default:
      return null;
  }
}

export function applyPresenterAction(
  currentSlide: number,
  totalSlides: number,
  action: PresenterKeyAction,
): number {
  if (totalSlides <= 0) return 0;
  const current = clamp(Math.round(currentSlide), 1, totalSlides);
  switch (action.type) {
    case "next":
      return clamp(current + 1, 1, totalSlides);
    case "prev":
      return clamp(current - 1, 1, totalSlides);
    case "first":
      return 1;
    case "last":
      return totalSlides;
    case "exit":
      return current;
  }
}
