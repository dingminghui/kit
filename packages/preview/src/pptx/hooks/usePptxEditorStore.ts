import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import type { EditorCommand, PptxPresentation } from "../types.js";
import { createPptxStore } from "../utils/history.js";

export function usePptxEditorStore(
  initial: PptxPresentation,
  onDirtyChange?: (dirty: boolean) => void,
) {
  const [store] = useState(() => createPptxStore(initial));
  const state = useStore(store);
  const temporal = useStore(store.temporal);
  const isDirty = state.version !== state.savedVersion;
  const reported = useRef<boolean | undefined>(undefined);

  useEffect(() => {
    if (reported.current === isDirty) return;
    reported.current = isDirty;
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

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
  };
}
export type PptxEditorStore = ReturnType<typeof usePptxEditorStore>;
