import { clamp } from "./source.js";

export interface VirtualRange {
  start: number;
  end: number;
}

export interface VirtualRangeInput {
  count: number;
  scrollTop: number;
  viewportHeight: number;
  slideHeight: number;
  gap?: number;
  overscan?: number;
}

export const DEFAULT_VIEWER_OVERSCAN = 2;

export function getVisibleSlideRange({
  count,
  scrollTop,
  viewportHeight,
  slideHeight,
  gap = 0,
  overscan = DEFAULT_VIEWER_OVERSCAN,
}: VirtualRangeInput): VirtualRange {
  if (count <= 0) return { start: 1, end: 0 };
  const safeOverscan = Math.max(0, Math.floor(overscan));
  if (slideHeight <= 0 || viewportHeight <= 0) {
    return { start: 1, end: Math.min(count, 1 + safeOverscan) };
  }
  const step = Math.max(1, slideHeight + Math.max(0, gap));
  const top = Math.max(0, scrollTop);
  const firstVisible = Math.floor(top / step) + 1;
  const lastVisible = Math.floor(Math.max(0, top + viewportHeight - 1) / step) + 1;
  return {
    start: clamp(firstVisible - safeOverscan, 1, count),
    end: clamp(lastVisible + safeOverscan, 1, count),
  };
}

export function shouldMountSlide(
  slideNumber: number,
  range: VirtualRange,
  pinnedSlide?: number,
): boolean {
  if (pinnedSlide !== undefined && slideNumber === pinnedSlide) return true;
  return slideNumber >= range.start && slideNumber <= range.end;
}
