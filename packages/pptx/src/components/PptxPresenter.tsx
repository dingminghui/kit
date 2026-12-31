import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { useLatest } from "../hooks/useLatest.js";
import { usePptxDocument } from "../hooks/usePptxDocument.js";
import { usePptxFonts } from "../hooks/usePptxFonts.js";
import { usePptxScale } from "../hooks/usePptxScale.js";
import type { PptxPresenterProps } from "../types.js";
import { applyPresenterAction, resolvePresenterKeyAction } from "../utils/presenterKeys.js";
import { clamp } from "../utils/source.js";
import { DEFAULT_STREAM_SLIDE_SIZE } from "../utils/stream.js";
import { PptxSlide } from "./slide/PptxSlide.js";

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function isInteractiveClick(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest("a, button, input, textarea, select, [data-pptx-presenter-control]"),
  );
}

export function PptxPresenter(props: PptxPresenterProps) {
  const {
    slide: controlled,
    autoFullscreen = false,
    clickToAdvance = true,
    minScale,
    maxScale,
    onScaleChange,
    fontMap,
    visibleElementIds,
    enteringElementIds,
    renderNotes,
    presenterRef,
    className,
    style,
  } = props;

  const doc = usePptxDocument(props);
  const { presentation, status } = doc;
  const numSlides = presentation?.slides.length ?? 0;
  const size = presentation?.size ?? DEFAULT_STREAM_SLIDE_SIZE;
  usePptxFonts(presentation?.usedFonts, props);

  const containerRef = useRef<HTMLDivElement>(null);
  const { viewport: stageRef, scale } = usePptxScale(size, {
    fitMode: "fit-page",
    minScale,
    maxScale,
    onScaleChange,
  });

  const [localSlide, setLocalSlide] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const wasFullscreen = useRef(false);
  const slide = numSlides > 0 ? clamp(Math.round(controlled ?? localSlide), 1, numSlides) : 0;

  const slideRef = useRef(slide);
  slideRef.current = slide;
  const numSlidesRef = useRef(numSlides);
  numSlidesRef.current = numSlides;

  const onSlideChange = useLatest(props.onSlideChange);
  const onExit = useLatest(props.onExit);
  const onFullscreenChange = useLatest(props.onFullscreenChange);

  const goToSlide = useCallback(
    (target: number) => {
      const total = numSlidesRef.current;
      if (!total) return;
      const next = clamp(Math.round(target), 1, total);
      if (next === slideRef.current) return;
      if (controlled === undefined) {
        slideRef.current = next;
        setLocalSlide(next);
      }
      onSlideChange.current?.(next);
    },
    [controlled, onSlideChange],
  );

  const nextSlide = useCallback(() => {
    goToSlide(slideRef.current + 1);
  }, [goToSlide]);

  const prevSlide = useCallback(() => {
    goToSlide(slideRef.current - 1);
  }, [goToSlide]);

  const enterFullscreen = useCallback(async () => {
    const node = containerRef.current;
    if (!node || typeof node.requestFullscreen !== "function") return;
    if (document.fullscreenElement === node) return;
    try {
      await node.requestFullscreen();
    } catch {
      // 非用户手势或宿主限制时浏览器会拒绝全屏，保持嵌入式放映不抛出异常。
    }
  }, []);

  const exitFullscreen = useCallback(async () => {
    if (typeof document === "undefined" || !document.fullscreenElement) return;
    if (typeof document.exitFullscreen !== "function") return;
    try {
      await document.exitFullscreen();
    } catch {
      // 忽略已退出状态下的重复调用。
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (typeof document !== "undefined" && document.fullscreenElement === containerRef.current) {
      await exitFullscreen();
    } else {
      await enterFullscreen();
    }
  }, [enterFullscreen, exitFullscreen]);

  useImperativeHandle(
    presenterRef,
    () => ({
      goToSlide,
      nextSlide,
      prevSlide,
      enterFullscreen,
      exitFullscreen,
      toggleFullscreen,
      reload: doc.reload,
    }),
    [
      goToSlide,
      nextSlide,
      prevSlide,
      enterFullscreen,
      exitFullscreen,
      toggleFullscreen,
      doc.reload,
    ],
  );

  useEffect(() => {
    if (!autoFullscreen) return;
    void enterFullscreen();
  }, [autoFullscreen, enterFullscreen]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleFullscreenChange = () => {
      const active = Boolean(
        containerRef.current && document.fullscreenElement === containerRef.current,
      );
      setIsFullscreen(active);
      onFullscreenChange.current?.(active);
      if (wasFullscreen.current && !active) {
        wasFullscreen.current = false;
        onExit.current?.();
        return;
      }
      wasFullscreen.current = active;
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, [onExit, onFullscreenChange]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return;
      const action = resolvePresenterKeyAction(event);
      if (!action) return;
      event.preventDefault();
      if (action.type === "exit") {
        if (document.fullscreenElement === containerRef.current) {
          void exitFullscreen();
        } else {
          onExit.current?.();
        }
        return;
      }
      const next = applyPresenterAction(slideRef.current, numSlidesRef.current, action);
      goToSlide(next);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [exitFullscreen, goToSlide, onExit]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !clickToAdvance) return;
    const handleStageClick = (event: MouseEvent) => {
      if (isInteractiveClick(event.target)) return;
      const selection = typeof window !== "undefined" ? window.getSelection()?.toString() : "";
      if (selection) return;
      nextSlide();
    };
    stage.addEventListener("click", handleStageClick);
    return () => stage.removeEventListener("click", handleStageClick);
  }, [clickToAdvance, nextSlide, stageRef]);

  const activeSlide = slide > 0 ? presentation?.slides[slide - 1] : undefined;

  return (
    <div
      ref={containerRef}
      data-pptx-presenter=""
      data-status={status}
      data-slide={slide}
      data-scale={scale}
      data-fullscreen={isFullscreen || undefined}
      role="region"
      aria-label="幻灯片放映"
      tabIndex={-1}
      className={className}
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#000",
        outline: "none",
        ...style,
      }}
    >
      <div
        ref={stageRef}
        style={{
          position: "relative",
          flex: "1 1 0%",
          minHeight: 0,
          minWidth: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          userSelect: "none",
          cursor: clickToAdvance ? "pointer" : undefined,
        }}
      >
        {presentation && activeSlide && (
          <PptxSlide
            slide={activeSlide}
            size={size}
            themeColors={presentation.themeColors}
            slideNumber={slide}
            scale={scale}
            fontMap={fontMap}
            visibleElementIds={visibleElementIds}
            enteringElementIds={enteringElementIds}
          />
        )}
      </div>
      {renderNotes && activeSlide && (
        <div data-pptx-presenter-control="" style={{ flexShrink: 0 }}>
          {renderNotes(activeSlide, slide - 1)}
        </div>
      )}
    </div>
  );
}
