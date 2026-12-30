import type { MouseEvent, PointerEvent, RefObject } from "react";
import { useLayoutEffect, useRef } from "react";
import type { EditableElement, GeometryUpdate, PptxEditorCanvasProps } from "../types.js";
import { canvasKeys } from "../utils/canvasKeys.js";
import { toLogicalDelta } from "../utils/geometry.js";
import { doubleClickTarget, resolveHit } from "../utils/gestures.js";
import { groupScope } from "../utils/group.js";

const MOVEABLE_HANDLE_SELECTOR = ".moveable-control, .moveable-rotation-control, .moveable-line";

export function isMoveableDeepPenetrationTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest(MOVEABLE_HANDLE_SELECTOR)) return false;
  return Boolean(target.closest(".moveable-area"));
}

export function usePptxCanvasGestures(
  props: PptxEditorCanvasProps,
  scale: number,
  viewport: RefObject<HTMLDivElement | null>,
) {
  const { editor, readOnly = false, disableKeyboard = false, interactions } = props;
  const capabilities = {
    drag: !readOnly && (interactions?.drag ?? true),
    resize: !readOnly && (interactions?.resize ?? true),
    rotate: !readOnly && (interactions?.rotate ?? true),
    marquee: !readOnly && (interactions?.marquee ?? true),
    inlineText: !readOnly && (interactions?.inlineText ?? true),
    keyboard: !readOnly && !disableKeyboard && (interactions?.keyboard ?? true),
    clipboard: !readOnly && (interactions?.clipboard ?? true),
    drop: !readOnly && (interactions?.drop ?? true),
    crop: !readOnly && (interactions?.crop ?? true),
    zoom: interactions?.zoom ?? true,
    pan: interactions?.pan ?? true,
  };
  const {
    activeSlide,
    activeGroupPath,
    selectedIds,
    selectElements,
    finishTextEdit,
    cancelPreview,
  } = editor;
  const elements = activeSlide?.elements ?? [];
  const overlay = useRef<HTMLDivElement>(null);
  const transformSnapshot = useRef<{
    items: Map<string, EditableElement>;
    restore: () => void;
  } | null>(null);
  function releaseTransform() {
    transformSnapshot.current?.restore();
    transformSnapshot.current = null;
  }
  useLayoutEffect(
    () => () => {
      releaseTransform();
      cancelPreview();
    },
    [editor.activeSlideId, scale, cancelPreview],
  );
  function position(event: MouseEvent) {
    const rect = overlay.current!.getBoundingClientRect();
    return toLogicalDelta({ x: event.clientX - rect.left, y: event.clientY - rect.top }, scale);
  }
  function hit(event: MouseEvent, deep = event.altKey) {
    return resolveHit(
      elements,
      groupScope(elements, activeGroupPath),
      position(event),
      scale,
      deep,
    );
  }
  function focus() {
    viewport.current?.focus({ preventScroll: true });
  }
  function isDeepModifier(event: Pick<MouseEvent, "altKey" | "ctrlKey" | "metaKey" | "shiftKey">) {
    return event.altKey || ((event.metaKey || event.ctrlKey) && !event.shiftKey);
  }
  function handlePointerDownCapture(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !overlay.current) return;
    if (!isDeepModifier(event) || !isMoveableDeepPenetrationTarget(event.target)) return;
    // 在捕获阶段拦截 Moveable 内部拖拽区的穿透点击，避免旧外层组合同时进入拖拽态。
    const { scope, item } = hit(event, true);
    if (!item) return;
    event.stopPropagation();
    focus();
    selectElements([item.uid], scope.path);
  }
  function handleMouseDownCapture(event: MouseEvent<HTMLDivElement>) {
    if (event.button !== 0 || !overlay.current) return;
    if (!isDeepModifier(event) || !isMoveableDeepPenetrationTarget(event.target)) return;
    // react-moveable 桌面端监听 mousedown，需同步拦截防止外层组合被误拖。
    event.stopPropagation();
  }
  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !overlay.current) return;
    if (event.target instanceof Element && event.target.closest(".moveable-control-box")) return;
    focus();
    const deep = isDeepModifier(event);
    const { scope, item } = hit(event, deep);
    const multi = event.shiftKey && scope.parent?.uid === editor.activeGroup?.uid;
    if (!item) {
      if (!multi) selectElements([], scope.path);
    } else if (multi) {
      const ids = selectedIds.includes(item.uid)
        ? selectedIds.filter((id) => id !== item.uid)
        : [...selectedIds, item.uid];
      selectElements(ids, scope.path);
    } else if (deep || !selectedIds.includes(item.uid)) selectElements([item.uid], scope.path);
  }
  function doubleClick(event: MouseEvent<HTMLDivElement>) {
    const direct = event.altKey || event.metaKey || event.ctrlKey;
    const target = doubleClickTarget(
      elements,
      groupScope(elements, activeGroupPath),
      position(event),
      scale,
      direct,
    );
    if (!target) return;
    const pathChanged =
      target.path.length !== activeGroupPath.length ||
      target.path.some((uid, index) => uid !== activeGroupPath[index]);
    const canEdit = target.cropId
      ? capabilities.crop
      : capabilities.inlineText && Boolean(target.editId || target.tableCell);
    if (pathChanged || !canEdit) selectElements(target.ids, target.path);
    if (!canEdit) return;
    if (target.editId) editor.startTextEdit(target.editId);
    else if (target.tableCell) {
      const { uid, row, col } = target.tableCell;
      editor.startTableCellEdit(uid, row, col);
    } else if (target.cropId) {
      editor.startImageCrop(target.cropId);
    }
  }
  function contextMenu(event: MouseEvent<HTMLDivElement>) {
    const { item } = hit(event);
    if (!item) return;
    if (props.onElementContextMenu) {
      event.preventDefault();
      event.stopPropagation();
      props.onElementContextMenu(item, event);
    } else if (!editor.selectedIds.includes(item.uid)) {
      selectElements([item.uid]);
    }
  }
  function exitText() {
    finishTextEdit();
    focus();
  }
  function cancel() {
    if (editor.cropElementId) {
      editor.finishImageCrop(false);
    } else if (transformSnapshot.current || editor.isPreviewing) {
      releaseTransform();
      cancelPreview();
    } else if (editor.editingElementId) exitText();
    else if (selectedIds.length) editor.clearSelection();
    else editor.exitGroup();
  }
  return {
    overlay,
    transformSnapshot,
    size: editor.presentation.size,
    scopeItems: editor.scopeElements,
    selected: editor.selectedElements,
    selectedIds,
    activeGroup: editor.activeGroup,
    editingElementId: editor.editingElementId,
    editingCell: editor.editingCell,
    cropElementId: editor.cropElementId,
    select: selectElements,
    attachTextEditor: editor.attachTextEditor,
    moveTableCellEdit: editor.moveTableCellEdit,
    previewTableTrack: editor.previewTableTrack,
    previewImageCrop: editor.previewImageCrop,
    finishImageCrop: editor.finishImageCrop,
    handlePointerDownCapture,
    handleMouseDownCapture,
    handlePointerDown,
    doubleClick,
    contextMenu,
    exitText,
    capabilities,
    onKeyDown: capabilities.keyboard ? canvasKeys(editor, cancel) : undefined,
    previewGeometry(updates: GeometryUpdate[]) {
      if (transformSnapshot.current) editor.previewGeometry(updates);
    },
    commitTransform() {
      releaseTransform();
      editor.commitTransform();
    },
  };
}
export type CanvasGestures = ReturnType<typeof usePptxCanvasGestures>;
