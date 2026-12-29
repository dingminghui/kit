import { produce } from "immer";
import { temporal } from "zundo";
import { createStore } from "zustand/vanilla";
import type {
  EditorAction,
  EditorCommand,
  EditorSnapshot,
  EditorState,
  PptxPresentation,
} from "../types.js";
import { applyCommand } from "./commands.js";
import { normalizePresentation } from "./normalize.js";

export interface PptxStoreState {
  presentation: EditorState["presentation"];
  version: number;
  nextVersion: number;
  savedVersion: number;
  baseline: EditorSnapshot | null;
  previewCommand: (command: EditorCommand) => void;
  commitCommand: (command?: EditorCommand) => void;
  cancelPreview: () => void;
  markSaved: (version?: number) => void;
}

export function createPptxStore(doc: PptxPresentation) {
  const initial = normalizePresentation(doc);
  const store = createStore<PptxStoreState>()(
    temporal(
      (set, get) => ({
        presentation: initial,
        version: 0,
        nextVersion: 1,
        savedVersion: 0,
        baseline: null,
        previewCommand(command) {
          const state = get();
          const current: EditorSnapshot = state.baseline ?? {
            presentation: state.presentation,
            version: state.version,
          };
          const preview = applyCommand(current.presentation, command, state.nextVersion);
          store.temporal.getState().pause();
          set({ baseline: current, presentation: preview });
        },
        cancelPreview() {
          const { baseline } = get();
          if (!baseline) return;
          store.temporal.getState().pause();
          set({ presentation: baseline.presentation, version: baseline.version, baseline: null });
          store.temporal.getState().resume();
        },
        commitCommand(command) {
          const state = get();
          const current: EditorSnapshot = state.baseline ?? {
            presentation: state.presentation,
            version: state.version,
          };
          const result = command
            ? applyCommand(current.presentation, command, state.nextVersion)
            : state.presentation;
          if (result === current.presentation) {
            if (state.baseline) {
              store.temporal.getState().pause();
              set({
                presentation: current.presentation,
                version: current.version,
                baseline: null,
              });
              store.temporal.getState().resume();
            }
            return;
          }
          // 若此前处于预览态，先恢复到基线再开启追踪，使 zundo 精确记录一条快照。
          if (state.baseline) {
            store.temporal.getState().pause();
            set({
              presentation: current.presentation,
              version: current.version,
              baseline: null,
            });
          }
          store.temporal.getState().resume();
          set({
            presentation: result,
            baseline: null,
            version: state.nextVersion,
            nextVersion: state.nextVersion + 1,
          });
        },
        markSaved(version) {
          set((state) => ({ savedVersion: version ?? state.version }));
        },
      }),
      {
        limit: 80,
        partialize: ({ presentation, version }) => ({ presentation, version }),
        equality: (a, b) => a.presentation === b.presentation && a.version === b.version,
      },
    ),
  );
  return store;
}

export function createEditorState(doc: PptxPresentation): EditorState {
  return {
    presentation: normalizePresentation(doc),
    version: 0,
    nextVersion: 1,
    savedVersion: 0,
    past: [],
    future: [],
    baseline: null,
  };
}

export function reduceEditor(state: EditorState, action: EditorAction): EditorState {
  const { presentation, version, nextVersion, baseline } = state;
  const current: EditorSnapshot = baseline ?? { presentation, version };
  switch (action.type) {
    case "preview": {
      const preview = applyCommand(current.presentation, action.command, nextVersion);
      return produce(state, (draft) => {
        draft.baseline = current;
        draft.presentation = preview;
      });
    }
    case "cancel":
      if (!baseline) return state;
      return produce(state, (draft) => {
        draft.presentation = baseline.presentation;
        draft.version = baseline.version;
        draft.baseline = null;
      });
    case "commit": {
      const result = action.command
        ? applyCommand(current.presentation, action.command, nextVersion)
        : presentation;
      if (result === current.presentation) {
        return baseline ? reduceEditor(state, { type: "cancel" }) : state;
      }
      return produce(state, (draft) => {
        draft.presentation = result;
        draft.baseline = null;
        draft.past = [...draft.past.slice(-79), current];
        draft.future = [];
        draft.version = nextVersion;
        draft.nextVersion = nextVersion + 1;
      });
    }
    case "undo": {
      const prev = state.past.at(-1);
      if (!prev) return reduceEditor(state, { type: "cancel" });
      return produce(state, (draft) => {
        draft.presentation = prev.presentation;
        draft.version = prev.version;
        draft.baseline = null;
        draft.past.pop();
        draft.future.push(current);
      });
    }
    case "redo": {
      const next = state.future.at(-1);
      if (!next) return reduceEditor(state, { type: "cancel" });
      return produce(state, (draft) => {
        draft.presentation = next.presentation;
        draft.version = next.version;
        draft.baseline = null;
        draft.past.push(current);
        draft.future.pop();
      });
    }
    case "save":
      return produce(state, (draft) => {
        draft.savedVersion = action.version ?? version;
      });
  }
}
