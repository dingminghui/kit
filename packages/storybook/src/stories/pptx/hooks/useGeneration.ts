import type { PptxPresentation, StreamSseEvent } from "@kit/pptx";
import { usePptxEditor, usePptxStream } from "@kit/pptx";
import { useEffect, useRef, useState } from "react";
import { buildRegeneratedSlide, DECK_FINAL_TITLE, loadDeckFinal, pageId } from "../utils/deck.js";

const FAILED_PAGE_INDEX = 2;

export function useGeneration() {
  const [message, setMessage] = useState("点击「模拟流式生成」，基于 deck_final.pptx 逐页流式渲染");
  const [events, setEvents] = useState<string[]>([]);
  const [loadingDeck, setLoadingDeck] = useState(false);
  const deckRef = useRef<PptxPresentation | null>(null);
  const readyIndexes = useRef<Set<number>>(new Set());
  const revisions = useRef(new Map<number, number>());
  const timers = useRef<number[]>([]);

  const editor = usePptxEditor({
    fileName: "deck_final.pptx",
    onPresentationChange(_, { source, version }) {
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
      if (event.type === "complete") setMessage("生成结束，可重生成任意页并撤销验证");
    },
  });

  useEffect(() => {
    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  function appendDeckSlide(deck: PptxPresentation, pageIndex: number) {
    const slide = deck.slides[pageIndex];
    if (!slide) return;
    readyIndexes.current.add(pageIndex);
    const ordered = Array.from(readyIndexes.current).sort((a, b) => a - b);
    const insertAt = ordered.indexOf(pageIndex);
    editor.appendStreamSlide(structuredClone(slide), {
      slideId: pageId(pageIndex + 1),
      index: insertAt,
    });
  }

  async function start() {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    readyIndexes.current.clear();
    revisions.current.clear();
    setEvents([]);

    setLoadingDeck(true);
    setMessage("正在解析 deck_final.pptx 真实素材…");
    let deck: PptxPresentation;
    try {
      deck = await loadDeckFinal();
      deckRef.current = deck;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "样例加载失败");
      setLoadingDeck(false);
      return;
    }
    setLoadingDeck(false);

    const total = deck.slides.length;
    const taskId = "deck-" + Date.now();
    const push = stream.pushEvent;

    editor.loadPresentation({
      slides: [],
      size: deck.size,
      themeColors: deck.themeColors,
      usedFonts: deck.usedFonts,
      slideTexts: [],
    });
    push({
      type: "init",
      taskId,
      totalSlides: total,
      title: DECK_FINAL_TITLE,
      size: deck.size,
      themeColors: deck.themeColors,
    });
    setMessage(`正在解析大纲并规划 ${total} 页版式…`);

    function schedule(ms: number, action: () => void) {
      timers.current.push(window.setTimeout(action, ms));
    }

    schedule(260, () => {
      push({ type: "status", taskId, stage: "outline", message: "正在生成封面与目录页…" });
    });

    const loadedDeck = deck;
    let delay = 600;
    for (let i = 0; i < total; i++) {
      const pageIndex = i;
      const currentDelay = delay;
      if (pageIndex === FAILED_PAGE_INDEX) {
        schedule(currentDelay, () => {
          push({
            type: "slide_error",
            taskId,
            index: pageIndex,
            message: "图表渲染超时",
          });
        });
      } else {
        schedule(currentDelay, () => {
          appendDeckSlide(loadedDeck, pageIndex);
          const readyEvent: StreamSseEvent = {
            type: "slide_ready",
            taskId,
            index: pageIndex,
            slide: { slideId: pageId(pageIndex + 1), elements: [] },
          };
          push(readyEvent);
        });
      }
      delay += pageIndex === 0 ? 1200 : 650;
    }

    schedule(delay + 300, () => {
      const failed = readyIndexes.current.has(FAILED_PAGE_INDEX) ? [] : [FAILED_PAGE_INDEX];
      push({
        type: "complete",
        taskId,
        totalSlides: total,
        succeeded: total - failed.length,
        failedIndexes: failed,
      });
    });
  }

  function retry() {
    const deck = deckRef.current;
    if (!deck) return;
    appendDeckSlide(deck, FAILED_PAGE_INDEX);
    if (stream.status === "streaming" && stream.taskId) {
      stream.pushEvent({
        type: "slide_ready",
        taskId: stream.taskId,
        index: FAILED_PAGE_INDEX,
        slide: { slideId: pageId(FAILED_PAGE_INDEX + 1), elements: [] },
      });
    } else {
      setMessage("第 " + (FAILED_PAGE_INDEX + 1) + " 页已补齐，且未污染撤销栈");
    }
  }

  function regenerate(page: number) {
    const deck = deckRef.current;
    const baseSlide = deck?.slides[page - 1];
    if (!deck || !baseSlide) return;
    const revision = (revisions.current.get(page) ?? 0) + 1;
    revisions.current.set(page, revision);
    const id = pageId(page);
    editor.setActiveSlide(id);
    editor.replaceSlide(id, buildRegeneratedSlide(baseSlide, page, revision, deck.size.width));
    setMessage("第 " + page + " 页已重生成（v" + revision + "），点击撤销可恢复原稿");
  }

  return { editor, stream, message, events, loadingDeck, start, retry, regenerate };
}
