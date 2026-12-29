import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import type {
  EditablePresentation,
  EditorCommand,
  PptxPresentation,
  PptxSlideData,
} from "../types.js";
import { createPptxStore } from "../utils/history.js";

export function usePptxEditorStore(
  initial: PptxPresentation,
  onDirtyChange?: (dirty: boolean) => void,
  onPresentationChange?: (
    presentation: EditablePresentation,
    meta: { version: number; isDirty: boolean },
  ) => void,
) {
  const [store] = useState(() => createPptxStore(initial));
  const state = useStore(store);
  const temporal = useStore(store.temporal);
  const isDirty = state.version !== state.savedVersion;
  const reported = useRef<boolean | undefined>(undefined);
  const lastReportedVersion = useRef<number>(0);

  useEffect(() => {
    if (reported.current === isDirty) return;
    reported.current = isDirty;
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (!onPresentationChange || state.baseline || state.version === lastReportedVersion.current)
      return;
    lastReportedVersion.current = state.version;
    onPresentationChange(state.presentation, { version: state.version, isDirty });
  }, [isDirty, onPresentationChange, state.baseline, state.presentation, state.version]);

  const undo = useCallback(() => {
    const current = store.getState();
    if (current.baseline) current.cancelPreview();
    store.temporal.getState().undo();
  }, [store]);

  const redo = useCallback(() => {
    const current = store.getState();
    if (current.baseline) current.cancelPreview();
    store.temporal.getState().redo();
  }, [store]);

  const previewCommand = useCallback(
    (command: EditorCommand) => store.getState().previewCommand(command),
    [store],
  );
  const commitCommand = useCallback(
    (command?: EditorCommand) => store.getState().commitCommand(command),
    [store],
  );
  const cancelPreview = useCallback(() => store.getState().cancelPreview(), [store]);
  const markSaved = useCallback((version?: number) => store.getState().markSaved(version), [store]);
  const appendSlide = useCallback(
    (slide: PptxSlideData, options?: { slideId?: string; index?: number }) =>
      store.getState().appendSlide(slide, options),
    [store],
  );
  const replaceSlide = useCallback(
    (slideId: string, slide: PptxSlideData) =>
      store.getState().commitCommand({ type: "REPLACE_SLIDE", slideId, slide }),
    [store],
  );

  return {
    presentation: state.presentation,
    version: state.version,
    nextVersion: state.nextVersion,
    savedVersion: state.savedVersion,
    baseline: state.baseline,
    isDirty,
    canUndo: temporal.pastStates.length > 0,
    canRedo: temporal.futureStates.length > 0,
    previewCommand,
    commitCommand,
    cancelPreview,
    undo,
    redo,
    markSaved,
    appendSlide,
    replaceSlide,
  };
}
export type PptxEditorStore = ReturnType<typeof usePptxEditorStore>;
