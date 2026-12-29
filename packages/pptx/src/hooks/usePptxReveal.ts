import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EditableElement, EditableSlide } from "../types.js";
import { useLatest } from "./useLatest.js";

export interface PptxRevealCursor {
  x: number;
  y: number;
  left: number;
  top: number;
  width: number;
  height: number;
  elementIds: string[];
  primaryType: EditableElement["type"];
  label: string;
  step: number;
  totalSteps: number;
}

export interface UsePptxRevealOptions {
  /** 是否启用当前页的逐块入场编排 */
  enabled?: boolean;
  /** 受控播放状态；传入时由宿主接管，内部通过 onPlayingChange 请求变更 */
  playing?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  /** 受控当前步数（0 ~ totalSteps）；传入时由宿主接管 */
  step?: number;
  onStepChange?: (step: number) => void;
  /** 每块显现的间隔毫秒数，默认 220ms */
  stepDelayMs?: number;
  /** 单页最多拆分的视觉块数量，避免元素过多时动画过长，默认 12 */
  maxSteps?: number;
  /** 仅对指定 slideId 列表播放入场动画（未传则每次切换 slideId 均播放） */
  revealSlideIds?: ReadonlySet<string>;
  /** 当前页所有视觉块揭示完成时触发（可用于驱动宿主自动翻页） */
  onComplete?: (slideId: string) => void;
  /** 播放中被显式打断（skip）时触发（可用于关闭宿主自动翻页） */
  onInterrupt?: (slideId: string) => void;
}

export interface PptxRevealState {
  visibleElementIds: ReadonlySet<string> | undefined;
  enteringElementIds: ReadonlySet<string> | undefined;
  cursor: PptxRevealCursor | null;
  isPlaying: boolean;
  isCompleted: boolean;
  step: number;
  totalSteps: number;
  skip: () => void;
  replay: () => void;
  resetCompleted: (slideId?: string) => void;
}

interface RevealBatch {
  elements: EditableElement[];
  ids: string[];
  left: number;
  top: number;
  width: number;
  height: number;
  primaryType: EditableElement["type"];
  label: string;
}

function describeType(type: EditableElement["type"]): string {
  if (type === "chart") return "绘制数据图表";
  if (type === "table") return "编排数据表格";
  if (type === "image") return "置入图像素材";
  if (type === "group" || type === "diagram") return "组装内容卡片";
  if (type === "shape") return "绘制版式图形";
  if (type === "text") return "排版文案内容";
  return "渲染页面元素";
}

function pickPrimaryType(elements: EditableElement[]): EditableElement["type"] {
  const priority: EditableElement["type"][] = [
    "chart",
    "table",
    "image",
    "group",
    "diagram",
    "text",
    "shape",
  ];
  for (const kind of priority) {
    if (elements.some((item) => item.type === kind)) return kind;
  }
  return elements[0].type;
}

function buildBatches(elements: EditableElement[], maxSteps: number): RevealBatch[] {
  if (!elements.length) return [];

  // 锁定底图或底层铺满背景优先出现，其余按从上到下、从左到右阅读顺序排列。
  const sorted = [...elements].sort((a, b) => {
    const aBg = a.locked || a.role === "background" ? 0 : 1;
    const bBg = b.locked || b.role === "background" ? 0 : 1;
    if (aBg !== bBg) return aBg - bBg;
    const rowDiff = Math.round(a.top / 48) - Math.round(b.top / 48);
    if (rowDiff !== 0) return rowDiff;
    const colDiff = a.left - b.left;
    if (Math.abs(colDiff) > 8) return colDiff;
    return a.order - b.order;
  });

  const limit = Math.max(1, maxSteps);
  const groupSize = Math.max(1, Math.ceil(sorted.length / limit));
  const batches: RevealBatch[] = [];

  for (let i = 0; i < sorted.length; i += groupSize) {
    const chunk = sorted.slice(i, i + groupSize);
    let minLeft = Infinity;
    let minTop = Infinity;
    let maxRight = -Infinity;
    let maxBottom = -Infinity;
    for (const item of chunk) {
      minLeft = Math.min(minLeft, item.left);
      minTop = Math.min(minTop, item.top);
      maxRight = Math.max(maxRight, item.left + Math.max(item.width, 1));
      maxBottom = Math.max(maxBottom, item.top + Math.max(item.height, 1));
    }
    const primaryType = pickPrimaryType(chunk);
    batches.push({
      elements: chunk,
      ids: chunk.map((item) => item.uid),
      left: minLeft,
      top: minTop,
      width: Math.max(1, maxRight - minLeft),
      height: Math.max(1, maxBottom - minTop),
      primaryType,
      label: describeType(primaryType),
    });
  }

  return batches;
}

export function usePptxReveal(
  slide?: EditableSlide,
  options: UsePptxRevealOptions = {},
): PptxRevealState {
  const { enabled = false, stepDelayMs = 220, maxSteps = 12, revealSlideIds } = options;
  const callbacks = useLatest(options);
  const slideId = slide?.slideId;
  const shouldReveal = Boolean(
    enabled && slideId && (!revealSlideIds || revealSlideIds.has(slideId)),
  );
  const batches = useMemo(
    () => (slide ? buildBatches(slide.elements, maxSteps) : []),
    [slide, maxSteps],
  );
  const totalSteps = batches.length;

  const [localStep, setLocalStep] = useState(0);
  const [localPlaying, setLocalPlaying] = useState(false);
  const [replaySeed, setReplaySeed] = useState(0);
  const completedSlides = useRef<Set<string>>(new Set());

  const step = options.step ?? localStep;
  const playing = options.playing ?? localPlaying;

  const updateStep = useCallback(
    (next: number) => {
      if (callbacks.current.step === undefined) setLocalStep(next);
      callbacks.current.onStepChange?.(next);
    },
    [callbacks],
  );

  const updatePlaying = useCallback(
    (next: boolean) => {
      if (callbacks.current.playing === undefined) setLocalPlaying(next);
      callbacks.current.onPlayingChange?.(next);
    },
    [callbacks],
  );

  const isControlledPlaying = options.playing !== undefined;

  useEffect(() => {
    // 宿主显式传入 playing 时进入严格受控模式，不再由内部 completedSlides 自动改写播放态。
    if (isControlledPlaying) return;
    if (!shouldReveal || !slideId || totalSteps === 0) {
      updatePlaying(false);
      updateStep(totalSteps);
      return;
    }
    if (completedSlides.current.has(slideId) && replaySeed === 0) {
      updatePlaying(false);
      updateStep(totalSteps);
      return;
    }
    updateStep(0);
    updatePlaying(true);
  }, [
    isControlledPlaying,
    shouldReveal,
    slideId,
    totalSteps,
    replaySeed,
    updatePlaying,
    updateStep,
  ]);

  useEffect(() => {
    if (!playing || !slideId) return;
    if (step >= totalSteps) {
      completedSlides.current.add(slideId);
      updatePlaying(false);
      callbacks.current.onComplete?.(slideId);
      return;
    }
    const delay = step === 0 ? 110 : stepDelayMs;
    const timer = window.setTimeout(() => {
      updateStep(step + 1);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [playing, step, totalSteps, stepDelayMs, slideId, updatePlaying, updateStep, callbacks]);

  const skip = useCallback(() => {
    const wasPlaying = playing;
    if (slideId) completedSlides.current.add(slideId);
    updateStep(totalSteps);
    updatePlaying(false);
    if (wasPlaying && slideId) callbacks.current.onInterrupt?.(slideId);
  }, [playing, slideId, totalSteps, updateStep, updatePlaying, callbacks]);

  const replay = useCallback(() => {
    if (!slideId || totalSteps === 0) return;
    completedSlides.current.delete(slideId);
    setReplaySeed((n) => n + 1);
    updateStep(0);
    updatePlaying(true);
  }, [slideId, totalSteps, updateStep, updatePlaying]);

  const resetCompleted = useCallback((targetSlideId?: string) => {
    if (targetSlideId) completedSlides.current.delete(targetSlideId);
    else completedSlides.current.clear();
  }, []);

  const visibleElementIds = useMemo<ReadonlySet<string> | undefined>(() => {
    if (!playing) return undefined;
    const set = new Set<string>();
    for (let i = 0; i < Math.min(step, batches.length); i++) {
      for (const id of batches[i].ids) set.add(id);
    }
    return set;
  }, [playing, step, batches]);

  const enteringElementIds = useMemo<ReadonlySet<string> | undefined>(() => {
    if (!playing || step <= 0 || step > batches.length) return undefined;
    return new Set(batches[step - 1].ids);
  }, [playing, step, batches]);

  const cursor = useMemo<PptxRevealCursor | null>(() => {
    if (!playing || totalSteps === 0) return null;
    const activeBatch = batches[Math.max(0, Math.min(step - 1, batches.length - 1))];
    if (!activeBatch) return null;
    return {
      x: activeBatch.left + activeBatch.width * 0.72,
      y: activeBatch.top + activeBatch.height * 0.62,
      left: activeBatch.left,
      top: activeBatch.top,
      width: activeBatch.width,
      height: activeBatch.height,
      elementIds: activeBatch.ids,
      primaryType: activeBatch.primaryType,
      label: activeBatch.label,
      step: Math.max(1, Math.min(step, totalSteps)),
      totalSteps,
    };
  }, [playing, step, batches, totalSteps]);

  const isCompleted = Boolean(slideId && !playing && step >= totalSteps && totalSteps > 0);

  return {
    visibleElementIds,
    enteringElementIds,
    cursor,
    isPlaying: playing,
    isCompleted,
    step: playing ? step : totalSteps,
    totalSteps,
    skip,
    replay,
    resetCompleted,
  };
}
