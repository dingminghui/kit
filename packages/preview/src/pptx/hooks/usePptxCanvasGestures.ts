import type { MouseEvent, PointerEvent, RefObject } from "react";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { EditableSlide, GeometryUpdate } from "../types.js";
import { toLogicalDelta } from "../utils/geometry.js";
import { doubleClickTarget, resolveHit } from "../utils/gestures.js";
import type { GroupElement } from "../utils/group.js";
import { groupScope, localUpdates } from "../utils/group.js";
import { usePptxCanvasKeys } from "./usePptxCanvasKeys.js";
import type { PptxEditorStore } from "./usePptxEditorStore.js";
import { usePptxTextSession } from "./usePptxTextSession.js";

export function usePptxCanvasGestures(
  editor: PptxEditorStore,
  slide: EditableSlide,
  scale: number,
  viewport: RefObject<HTMLDivElement | null>,
) {
  const { elements, slideId } = slide;
  const [ids, select] = useState<string[]>([]);
  const [activeGroupPath, setPath] = useState<string[]>([]);
  const scope = useMemo(() => groupScope(elements, activeGroupPath), [elements, activeGroupPath]);
  const selectRoot = useCallback((nextIds: string[]) => {
    setPath([]);
    select(nextIds);
  }, []);
  const selectInScope = useCallback((path: string[], nextIds: string[]) => {
    setPath(path);
    select(nextIds);
  }, []);
  const session = usePptxTextSession(slideId, editor.commitCommand);
  const { editingElementId, edit, finishText } = session;
  const overlay = useRef<HTMLDivElement>(null);
  const transforming = useRef(false);
  const selected = scope.items.filter((item) => ids.includes(item.uid));
  const selectedIds = selected.map((item) => item.uid);
  const { cancelPreview } = editor;

  useLayoutEffect(() => {
    selectRoot([]);
    finishText();
  }, [slideId, finishText, selectRoot]);

  useLayoutEffect(() => {
    if (scope.path.length !== activeGroupPath.length) setPath(scope.path);
  }, [scope, activeGroupPath]);

  useLayoutEffect(() => {
    return () => {
      transforming.current = false;
      cancelPreview();
    };
  }, [slideId, scale, cancelPreview]);

  function focusCanvas() {
    viewport.current?.focus({ preventScroll: true });
  }

  function position(event: MouseEvent) {
    const rect = overlay.current!.getBoundingClientRect();
    return toLogicalDelta({ x: event.clientX - rect.left, y: event.clientY - rect.top }, scale);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !overlay.current) return;
    const rawTarget = event.target;
    if (rawTarget instanceof HTMLElement && rawTarget.closest(".moveable-control-box")) return;
    focusCanvas();
    const point = position(event);
    const { item: hit, scope: next } = resolveHit(elements, scope, point, scale, event.altKey);
    const changed = next.parent?.uid !== scope.parent?.uid;
    if (changed) setPath(next.path);
    if (editingElementId && hit?.uid === editingElementId) return;
    finishText();
    const multiple = !changed && (event.metaKey || event.ctrlKey || event.shiftKey);
    if (!hit) {
      if (!multiple) select([]);
      return;
    }
    if (multiple) {
      if (selectedIds.includes(hit.uid)) {
        select(selectedIds.filter((id) => id !== hit.uid));
      } else {
        select([...selectedIds, hit.uid]);
      }
      return;
    }
    if (event.altKey || !selectedIds.includes(hit.uid)) {
      select([hit.uid]);
    }
  }

  function doubleClick(event: MouseEvent<HTMLDivElement>) {
    const target = doubleClickTarget(elements, scope, position(event), scale);
    if (!target) return;
    setPath(target.path);
    select(target.ids);
    if (target.editId) edit(target.editId);
  }

  function enterGroup(group: GroupElement) {
    setPath([...scope.path, group.uid]);
    select([]);
    focusCanvas();
  }

  function groupSelected() {
    if (selected.length < 2) return;
    const groupUid = "group-" + globalThis.crypto.getRandomValues(new Uint32Array(2)).join("-");
    editor.commitCommand({
      type: "GROUP_ELEMENTS",
      slideId,
      ids: selected.map((item) => item.uid),
      groupUid,
    });
    select([groupUid]);
    focusCanvas();
  }

  function ungroup(group: GroupElement) {
    editor.commitCommand({ type: "UNGROUP_ELEMENTS", slideId, ids: [group.uid] });
    select(group.elements.map((child) => child.uid));
    focusCanvas();
  }

  function previewGeometry(updates: GeometryUpdate[], baseItems = selected) {
    editor.previewCommand({
      type: "UPDATE_ELEMENTS_GEOMETRY",
      slideId,
      updates: localUpdates(baseItems, updates, scope.parent),
    });
  }

  function commitGeometry(updates: GeometryUpdate[]) {
    editor.commitCommand({
      type: "UPDATE_ELEMENTS_GEOMETRY",
      slideId,
      updates: localUpdates(selected, updates, scope.parent),
    });
  }

  function commitTransform() {
    transforming.current = false;
    editor.commitCommand();
  }

  function exitText() {
    finishText();
    focusCanvas();
  }

  function cancel() {
    if (transforming.current) {
      transforming.current = false;
      cancelPreview();
      return;
    }
    if (editingElementId) return exitText();
    if (selected.length) return select([]);
    if (scope.parent) {
      setPath(scope.path.slice(0, -1));
      select([scope.parent.uid]);
    }
  }

  const localSelected = scope.children.filter((item) => ids.includes(item.uid));

  const onKeyDown = usePptxCanvasKeys({
    editor,
    slideId,
    selected,
    localSelected,
    select,
    selectRoot,
    groupSelected,
    ungroup,
    commitGeometry,
    editingElementId,
    dragging: () => transforming.current,
    cancel,
  });

  return {
    overlay,
    size: editor.presentation.size,
    scopeItems: scope.items,
    activeGroupPath: scope.path,
    activeGroup: scope.parent,
    localSelected,
    transforming,
    enterGroup,
    groupSelected,
    ungroup,
    exitText,
    selectRoot,
    selectInScope,
    previewGeometry,
    commitGeometry,
    commitTransform,
    select,
    session,
    selectedIds,
    selected,
    editingElementId,
    handlePointerDown,
    doubleClick,
    onKeyDown,
  };
}

export type CanvasGestures = ReturnType<typeof usePptxCanvasGestures>;
