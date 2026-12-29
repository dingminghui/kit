import type { PptxPresentation, PptxSlideData } from "../types.js";
import { findElementPath, groupScope, localUpdates } from "../utils/group.js";
import { createPptxStore } from "../utils/history.js";
import { AssetRegistry } from "../utils/normalize.js";
import { clamp } from "../utils/source.js";
import { normalizeStreamPresentation } from "../utils/stream.js";
import { elementCommands } from "./elements.js";
import { editorOutput } from "./output.js";
import { pageCommands } from "./pages.js";
import { createTextSession } from "./text.js";
import type {
  EditorCommand,
  GeometryUpdate,
  PptxChangeSource,
  PptxEditorState,
  UsePptxEditorOptions,
} from "./types.js";

function same(a: string[], b: string[]) {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

export function createEditorRuntime(initial: UsePptxEditorOptions) {
  let options = initial;
  const doc =
    initial.initialPresentation ??
    initial.presentation ??
    normalizeStreamPresentation({ taskId: "", slides: [] });
  const store = createPptxStore(doc);
  const owned = new AssetRegistry(initial.assets ? undefined : doc);
  const listeners = new Set<() => void>();
  let index = initial.slideIndex ?? initial.defaultSlideIndex ?? 0;
  let ids: string[] = [];
  let path: string[] = [];
  let transform: string[] | null = null;
  const output = editorOutput(snapshot, () => options, owned, publish);
  let state: PptxEditorState;
  const read = () => state;
  const text = createTextSession(
    () => options,
    publish,
    (uid, content) => {
      if (state.activeSlideId)
        dispatch({
          type: "UPDATE_ELEMENT_PROPS",
          slideId: state.activeSlideId,
          uid,
          props: { content },
        });
    },
  );
  const { finishTextEdit } = text.actions;
  const elements = elementCommands(
    read,
    dispatch,
    selectElements,
    updateElementsGeometry,
    finishTextEdit,
  );

  function publish(source?: PptxChangeSource, notifySlide = true) {
    const prev = state;
    const { presentation, version, savedVersion, baseline } = store.getState();
    const { pastStates, futureStates } = store.temporal.getState();
    const numSlides = presentation.slides.length;
    index = clamp(options.slideIndex ?? index, 0, Math.max(0, numSlides - 1));
    const activeSlide = presentation.slides[index];
    const activeSlideId = activeSlide?.slideId;
    const changed = prev && prev.activeSlideId !== activeSlideId;
    if (changed) {
      ids = [];
      path = [];
    }
    const scope = groupScope(activeSlide?.elements ?? [], path);
    path = scope.path;
    const selectedElements = scope.items.filter((item) => ids.includes(item.uid));
    ids = selectedElements.map((item) => item.uid);
    const history = {
      version,
      savedVersion,
      canUndo: !!pastStates.length,
      canRedo: !!futureStates.length,
    };
    const isDirty = version !== savedVersion;
    state = {
      ...history,
      presentation,
      numSlides,
      activeSlide,
      activeSlideId,
      activeSlideIndex: index,
      isDirty,
      isPreviewing: !!baseline,
      isExporting: output.busy(),
      selectedIds: ids,
      selectedElements,
      activeGroupPath: path,
      activeGroup: scope.parent,
      scopeElements: scope.items,
      ...text.snapshot(),
    };
    if (!prev) return;
    listeners.forEach((listener) => listener());
    if (notifySlide && (changed || prev.activeSlideIndex !== index))
      options.onSlideChange?.(index, activeSlideId);
    if (!same(prev.activeGroupPath, path)) options.onGroupPathChange?.(path);
    if (!same(prev.selectedIds, ids)) options.onSelectionChange?.(ids, selectedElements);
    if (prev.isDirty !== isDirty) options.onDirtyChange?.(isDirty);
    if (
      prev.version !== version ||
      prev.savedVersion !== savedVersion ||
      prev.canUndo !== history.canUndo ||
      prev.canRedo !== history.canRedo
    )
      options.onHistoryChange?.(history);
    if (source)
      options.onPresentationChange?.(baseline?.presentation ?? presentation, {
        version,
        isDirty,
        source,
      });
  }
  publish();

  function selectElements(next: string[], groupPath = path) {
    if (state.editingElementId && (next.length !== 1 || next[0] !== state.editingElementId))
      finishTextEdit();
    ids = next;
    path = groupPath;
    publish();
  }
  function resolveIndex(target: number | string) {
    if (typeof target === "number") return target;
    return state.presentation.slides.findIndex((slide) => slide.slideId === target);
  }
  function setActiveSlide(target: number | string) {
    const next = resolveIndex(target);
    const slide = state.presentation.slides[next];
    if (!slide || next === index) return;
    if (options.slideIndex !== undefined) {
      options.onSlideChange?.(next, slide.slideId);
      return;
    }
    finishTextEdit();
    cancelPreview();
    index = next;
    publish();
  }
  function syncSlides(source: PptxChangeSource, target?: number) {
    const { slides } = store.getState().presentation;
    const previous = slides.findIndex((s) => s.slideId === state.activeSlideId);
    if (previous >= 0) index = previous;
    if (target !== undefined) index = target;
    const requested = index;
    publish(
      source,
      options.slideIndex === undefined ||
        requested === clamp(options.slideIndex, 0, slides.length - 1),
    );
    if (options.slideIndex !== undefined && requested !== index && slides[requested])
      options.onSlideChange?.(requested, slides[requested].slideId);
  }
  function dispatch(command: EditorCommand) {
    if (
      command.type === "ADD_SLIDE" ||
      command.type === "DELETE_SLIDE" ||
      command.type === "DUPLICATE_SLIDE" ||
      command.type === "REPLACE_SLIDE" ||
      command.type === "REORDER_SLIDE" ||
      command.type === "DELETE_ELEMENTS" ||
      command.type === "GROUP_ELEMENTS" ||
      command.type === "UNGROUP_ELEMENTS"
    )
      finishTextEdit();
    cancelPreview();
    const current = store.getState();
    current.commitCommand(command);
    if (store.getState().version === current.version) return;
    let target: number | undefined;
    if (command.type === "ADD_SLIDE")
      target = clamp(command.index ?? state.numSlides, 0, state.numSlides);
    if (command.type === "DUPLICATE_SLIDE") target = resolveIndex(command.slideId) + 1;
    if (command.type === "REPLACE_SLIDE" && command.slideId === state.activeSlideId) {
      ids = [];
      path = [];
    }
    if (!options.assets) owned.collect(command);
    syncSlides(command.type === "REPLACE_SLIDE" ? "replace" : "user", target);
    options.onCommand?.(command);
  }
  function replay(direction: "undo" | "redo") {
    finishTextEdit();
    cancelPreview();
    const version = state.version;
    store.temporal.getState()[direction]();
    if (store.getState().version !== version) syncSlides(direction);
  }
  function loadPresentation(doc: PptxPresentation) {
    finishTextEdit();
    cancelPreview();
    store.getState().loadPresentation(doc);
    if (!options.assets) owned.replace(doc.slides);
    elements.clearClipboard();
    index = options.defaultSlideIndex ?? 0;
    ids = [];
    path = [];
    publish("external");
  }
  function appendStreamSlide(slide: PptxSlideData, config?: { slideId?: string; index?: number }) {
    // 受控页码只能由宿主变更，编辑中避免前插导致焦点切到另一页。
    if (
      options.slideIndex !== undefined &&
      config?.index !== undefined &&
      config.index <= index &&
      (state.editingElementId || state.isPreviewing)
    ) {
      config = { ...config, index: index + 1 };
    }
    store.getState().appendSlide(slide, config);
    if (!options.assets) owned.collect(slide);
    syncSlides("stream");
  }
  function geometry(updates: GeometryUpdate[]): EditorCommand | undefined {
    if (!state.activeSlideId || !updates.length) return;
    const base = store.getState().baseline?.presentation ?? state.presentation;
    const scope = groupScope(base.slides[index].elements, path);
    return {
      type: "UPDATE_ELEMENTS_GEOMETRY",
      slideId: state.activeSlideId,
      updates: localUpdates(scope.items, updates, scope.parent),
    };
  }
  function updateElementsGeometry(updates: GeometryUpdate[]) {
    const command = geometry(updates);
    if (command) dispatch(command);
  }
  let pending: EditorCommand | undefined;
  function previewGeometry(updates: GeometryUpdate[]) {
    const command = geometry(updates);
    if (!command) return;
    if (!transform) {
      transform = updates.map((item) => item.uid);
      options.onTransformStart?.(transform);
    }
    pending = command;
    store.getState().previewCommand(command);
    publish();
  }
  function endTransform(commit: boolean) {
    if (!transform) return;
    const transforming = transform;
    transform = null;
    const command = pending;
    pending = undefined;
    if (commit) store.getState().commitCommand();
    else store.getState().cancelPreview();
    const changed = state.version !== store.getState().version;
    publish(changed ? "user" : undefined);
    if (changed && command) options.onCommand?.(command);
    options.onTransformEnd?.(transforming);
  }
  function cancelPreview() {
    endTransform(false);
  }
  function startTextEdit(uid: string) {
    const items = findElementPath(state.activeSlide?.elements ?? [], uid);
    const item = items?.at(-1);
    if (
      !items ||
      items.some((entry) => entry.locked) ||
      (item?.type !== "text" && item?.type !== "shape")
    )
      return;
    selectElements(
      [uid],
      items.slice(0, -1).map((entry) => entry.uid),
    );
    text.start(uid);
  }
  function snapshot() {
    finishTextEdit();
    return store.getState().baseline?.presentation ?? state.presentation;
  }
  const commands = {
    ...pageCommands(read, dispatch, resolveIndex),
    ...elements.actions,
    ...text.actions,
    setActiveSlide,
    loadPresentation,
    appendStreamSlide,
    dispatch,
    selectElements,
    startTextEdit,
    updateElementsGeometry,
    previewGeometry,
    cancelPreview,
    commitTransform() {
      endTransform(true);
    },
    clearSelection() {
      selectElements([]);
    },
    undo() {
      replay("undo");
    },
    redo() {
      replay("redo");
    },
    markSaved(version?: number) {
      store.getState().markSaved(version);
      publish();
    },
    ...output.actions,
  };
  return {
    read,
    commands,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    configure(next: UsePptxEditorOptions) {
      const previous = options.slideIndex;
      if (previous !== next.slideIndex) {
        finishTextEdit();
        cancelPreview();
      }
      options = next;
      if (previous !== next.slideIndex) publish(undefined, false);
    },
    dispose() {
      owned.dispose();
    },
  };
}
