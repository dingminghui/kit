import type { PptxPresentation, StreamSseEvent } from "@kit/pptx";
import { usePptxEditor, usePptxReveal, usePptxStream } from "@kit/pptx";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  buildRegeneratedSlide,
  DECK_FINAL_FILE,
  DECK_FINAL_TITLE,
  loadDeck,
  pageId,
} from "../utils/deck.js";

export interface UseGenerationOptions {
  /** 要流式模拟的样例文件名，默认 kit-pptx-feature-showcase.pptx */
  file?: string;
  /** 指定模拟单页失败的 0-based 页码；默认不注入失败，全量正常生成 */
  failedPageIndex?: number;
  /** 模拟中途发生不可恢复的全局流中断错误 */
  fatalAtPageIndex?: number;
  /** 是否开启当前页元素逐块显现与 AI 鼠标跟随 */
  enableReveal?: boolean;
  /** 初始是否开启自动翻页 */
  defaultAutoAdvance?: boolean;
}

const AUTO_ADVANCE_PAUSE_MS = 380;
const BACKGROUND_STREAM_DELAY_MS = 650;

export function useGeneration(options: UseGenerationOptions = {}) {
  const {
    file = DECK_FINAL_FILE,
    failedPageIndex,
    fatalAtPageIndex,
    enableReveal = true,
    defaultAutoAdvance = true,
  } = options;

  // 页码、自动翻页与揭示播放态全部由宿主受控管理。
  const [slideIndex, setSlideIndex] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(defaultAutoAdvance);
  const [revealPlaying, setRevealPlaying] = useState(false);
  const [revealStep, setRevealStep] = useState(0);
  const [deliveryTick, setDeliveryTick] = useState(0);
  const [message, setMessage] = useState(`点击「模拟流式生成」，基于 ${file} 逐页流式渲染`);
  const [events, setEvents] = useState<string[]>([]);
  const [loadingDeck, setLoadingDeck] = useState(false);

  const deckRef = useRef<PptxPresentation | null>(null);
  const taskIdRef = useRef<string | null>(null);
  const nextPageRef = useRef<number>(0);
  const readyIndexes = useRef<Set<number>>(new Set());
  const revisions = useRef(new Map<number, number>());
  const nextTimer = useRef<number | null>(null);

  const clearNextTimer = useCallback(() => {
    if (nextTimer.current !== null) {
      window.clearTimeout(nextTimer.current);
      nextTimer.current = null;
    }
  }, []);

  const stopAutoAdvance = useCallback((reason?: string) => {
    setAutoAdvance((prev) => {
      if (prev && reason) setMessage(reason);
      return false;
    });
  }, []);

  const editor = usePptxEditor({
    fileName: file,
    slideIndex,
    onSlideChange: setSlideIndex,
    onPresentationChange(_, { source, version }) {
      if (source === "user" || source === "undo" || source === "redo") {
        stopAutoAdvance();
      }
      if (source === "undo") setMessage("已撤销，恢复到版本 v" + version);
      if (source === "redo") setMessage("已重做，当前版本 v" + version);
    },
  });

  const stream = usePptxStream({
    onEvent(event) {
      setEvents((previous) => [event.type, ...previous].slice(0, 12));
      if (event.type === "status") setMessage(event.message);
      if (event.type === "slide_ready")
        setMessage("第 " + (event.index + 1) + " 页就绪，可直接编辑");
      if (event.type === "slide_error")
        setMessage("第 " + (event.index + 1) + " 页生成失败，可单独重试");
      if (event.type === "error") setMessage("流式连接中断：" + event.message);
      if (event.type === "complete") setMessage("全部页面生成完成，可自由编辑或单页 AI 重生成");
    },
  });

  const reveal = usePptxReveal(editor.activeSlide, {
    enabled: enableReveal && stream.status !== "idle",
    playing: revealPlaying,
    onPlayingChange: setRevealPlaying,
    step: revealStep,
    onStepChange: setRevealStep,
    stepDelayMs: 200,
    maxSteps: 12,
    onInterrupt() {
      stopAutoAdvance("已手动打断入场动画，自动翻页已关闭");
    },
  });

  const appendDeckSlide = useCallback(
    (deck: PptxPresentation, pageIndex: number) => {
      const slide = deck.slides[pageIndex];
      if (!slide) return;
      readyIndexes.current.add(pageIndex);
      const ordered = Array.from(readyIndexes.current).sort((a, b) => a - b);
      const insertAt = ordered.indexOf(pageIndex);
      editor.appendStreamSlide(structuredClone(slide), {
        slideId: pageId(pageIndex + 1),
        index: insertAt,
      });
      return insertAt;
    },
    [editor],
  );

  const deliverNextPage = useCallback(
    (shouldFocusNewSlide: boolean) => {
      const deck = deckRef.current;
      const taskId = taskIdRef.current;
      if (!deck || !taskId) return;

      const total = deck.slides.length;
      const pageIndex = nextPageRef.current;
      if (pageIndex >= total) {
        const failed =
          failedPageIndex !== undefined && !readyIndexes.current.has(failedPageIndex)
            ? [failedPageIndex]
            : [];
        stream.pushEvent({
          type: "complete",
          taskId,
          totalSlides: total,
          succeeded: total - failed.length,
          failedIndexes: failed,
        });
        return;
      }

      nextPageRef.current = pageIndex + 1;

      if (fatalAtPageIndex !== undefined && pageIndex === fatalAtPageIndex) {
        stream.pushEvent({
          type: "error",
          taskId,
          message: "上游模型服务响应超时（HTTP 504），生成已终止",
        });
        return;
      }

      if (failedPageIndex !== undefined && pageIndex === failedPageIndex) {
        stream.pushEvent({
          type: "slide_error",
          taskId,
          index: pageIndex,
          message: "图表渲染超时",
        });
        setDeliveryTick((n) => n + 1);
        return;
      }

      const insertedIndex = appendDeckSlide(deck, pageIndex);
      const readyEvent: StreamSseEvent = {
        type: "slide_ready",
        taskId,
        index: pageIndex,
        slide: { slideId: pageId(pageIndex + 1), elements: [] },
      };
      stream.pushEvent(readyEvent);
      if (shouldFocusNewSlide && insertedIndex !== undefined) {
        setSlideIndex(insertedIndex);
        if (enableReveal) {
          setRevealStep(0);
          setRevealPlaying(true);
        }
      }
      setDeliveryTick((n) => n + 1);
    },
    [appendDeckSlide, enableReveal, failedPageIndex, fatalAtPageIndex, stream.pushEvent],
  );

  // 自动翻页开启时：等待当前页逐块绘制完成后再推送并切到下一页，避免侧边栏抢跑提前出现。
  // 自动翻页关闭时：剩余页按后台静默节奏继续流式追加，不打断用户当前页编辑。
  useEffect(() => {
    clearNextTimer();
    if (stream.status !== "streaming") return;
    if (!deckRef.current || !taskIdRef.current) return;

    if (nextPageRef.current === 0) {
      nextTimer.current = window.setTimeout(() => {
        nextTimer.current = null;
        deliverNextPage(true);
      }, 360);
      return clearNextTimer;
    }

    if (autoAdvance && enableReveal) {
      if (reveal.isPlaying) return;
      nextTimer.current = window.setTimeout(() => {
        nextTimer.current = null;
        deliverNextPage(true);
      }, AUTO_ADVANCE_PAUSE_MS);
      return clearNextTimer;
    }

    nextTimer.current = window.setTimeout(() => {
      nextTimer.current = null;
      deliverNextPage(false);
    }, BACKGROUND_STREAM_DELAY_MS);
    return clearNextTimer;
  }, [
    stream.status,
    autoAdvance,
    enableReveal,
    reveal.isPlaying,
    deliveryTick,
    deliverNextPage,
    clearNextTimer,
  ]);

  useEffect(() => clearNextTimer, [clearNextTimer]);

  async function start() {
    clearNextTimer();
    readyIndexes.current.clear();
    revisions.current.clear();
    nextPageRef.current = 0;
    reveal.resetCompleted();
    setEvents([]);
    setSlideIndex(0);
    setRevealStep(0);
    setRevealPlaying(false);
    setAutoAdvance(defaultAutoAdvance);

    setLoadingDeck(true);
    setMessage(`正在解析 ${file} 真实素材…`);
    let deck: PptxPresentation;
    try {
      deck = await loadDeck(file);
      deckRef.current = deck;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "样例加载失败");
      setLoadingDeck(false);
      return;
    }
    setLoadingDeck(false);

    const total = deck.slides.length;
    const taskId = "deck-" + Date.now();
    taskIdRef.current = taskId;

    editor.loadPresentation({
      slides: [],
      size: deck.size,
      themeColors: deck.themeColors,
      usedFonts: deck.usedFonts,
      slideTexts: [],
    });
    stream.pushEvent({
      type: "init",
      taskId,
      totalSlides: total,
      title: file === DECK_FINAL_FILE ? DECK_FINAL_TITLE : file,
      size: deck.size,
      themeColors: deck.themeColors,
    });
    stream.pushEvent({
      type: "status",
      taskId,
      stage: "outline",
      message: `正在解析大纲并规划 ${total} 页版式…`,
    });
    setDeliveryTick((n) => n + 1);
  }

  function interruptAndEdit() {
    if (reveal.isPlaying) reveal.skip();
    else stopAutoAdvance("已手动介入画布，自动翻页已关闭");
  }

  function selectSlideManually(id: string) {
    stopAutoAdvance("已手动切换页面，自动翻页已关闭");
    editor.setActiveSlide(id);
  }

  function toggleAutoAdvance() {
    setAutoAdvance((prev) => {
      const next = !prev;
      setMessage(next ? "已开启自动翻页" : "已关闭自动翻页");
      return next;
    });
  }

  function retry(pageIndex: number) {
    const deck = deckRef.current;
    if (!deck) return;
    appendDeckSlide(deck, pageIndex);
    if (stream.status === "streaming" && stream.taskId) {
      stream.pushEvent({
        type: "slide_ready",
        taskId: stream.taskId,
        index: pageIndex,
        slide: { slideId: pageId(pageIndex + 1), elements: [] },
      });
    } else {
      setMessage(`第 ${pageIndex + 1} 页已补齐，且未污染撤销栈`);
    }
  }

  function regenerate(page: number) {
    const deck = deckRef.current;
    const baseSlide = deck?.slides[page - 1];
    if (!deck || !baseSlide) return;
    stopAutoAdvance();
    const revision = (revisions.current.get(page) ?? 0) + 1;
    revisions.current.set(page, revision);
    const id = pageId(page);
    editor.setActiveSlide(id);
    editor.replaceSlide(id, buildRegeneratedSlide(baseSlide, page, revision, deck.size.width));
    if (enableReveal) reveal.replay();
    setMessage("第 " + page + " 页已重生成（v" + revision + "），点击撤销可恢复原稿");
  }

  return {
    editor,
    stream,
    reveal,
    autoAdvance,
    toggleAutoAdvance,
    interruptAndEdit,
    selectSlideManually,
    message,
    events,
    loadingDeck,
    start,
    retry,
    regenerate,
  };
}
