import type {
  EditableElement,
  EditablePresentation,
  EditableSlide,
  EditorCommand,
  LayerAction,
} from "../types.js";
import { updateChartElement } from "./chartEdit.js";
import { unionBounds } from "./geometry.js";
import { canEnter, expandGroup, isGroup } from "./group.js";
import { normalizeElements, normalizeSlide } from "./normalize.js";
import { extractPlainText, extractSlideText } from "./sanitize.js";
import { clamp } from "./source.js";
import {
  deleteTableCol,
  deleteTableRow,
  insertTableCol,
  insertTableRow,
  mergeTableCells,
  resizeTableTrack,
  splitTableCell,
  updateTableCell,
} from "./table.js";

function reorder(items: EditableElement[], ids: Set<string>, action: LayerAction) {
  const selected = (item: EditableElement) => ids.has(item.uid);
  if (action === "front" || action === "back") {
    const first = items.filter((item) => selected(item) === (action === "back"));
    const last = items.filter((item) => selected(item) !== (action === "back"));
    return [...first, ...last];
  }
  const result = [...items];
  if (action === "backward") result.reverse();
  for (let i = result.length - 2; i >= 0; i--) {
    if (selected(result[i]) && !selected(result[i + 1]))
      [result[i], result[i + 1]] = [result[i + 1], result[i]];
  }
  if (action === "backward") result.reverse();
  return result;
}

function protectedStripDimension(child: EditableElement, sx: number, sy: number) {
  if (child.type !== "shape") return;
  const scaleX = Math.abs(sx - 1) >= 1e-6;
  const scaleY = Math.abs(sy - 1) >= 1e-6;
  if (scaleX === scaleY) return;
  const thickness = scaleX ? child.width : child.height;
  const length = scaleX ? child.height : child.width;
  if (thickness <= 0 || thickness > 6 || length / thickness < 8) return;
  if (extractPlainText(child.content)) return;
  return scaleX ? "width" : "height";
}

function patch(item: EditableElement, changes: Partial<EditableElement>): EditableElement {
  if (Object.entries(changes).every(([key, value]) => Reflect.get(item, key) === value))
    return item;
  const next = { ...item, ...changes } as EditableElement;
  if (item.width === next.width && item.height === next.height) return next;
  const sx = item.width ? next.width / item.width : 1;
  const sy = item.height ? next.height / item.height : 1;
  if (next.type === "table") {
    if (sx !== 1) next.colWidths = next.colWidths.map((width) => width * sx);
    if (sy !== 1) next.rowHeights = next.rowHeights.map((height) => height * sy);
  }
  if (next.type === "group" || next.type === "diagram") {
    return {
      ...next,
      elements: next.elements.map((child) => {
        const keep = protectedStripDimension(child, sx, sy);
        return patch(child, {
          left: child.left * sx,
          top: child.top * sy,
          width: keep === "width" ? child.width : child.width * sx,
          height: keep === "height" ? child.height : child.height * sy,
        });
      }),
    } as EditableElement;
  }
  return next;
}

function ordered(items: EditableElement[], next: EditableElement[]) {
  if (items.length === next.length && next.every((item, i) => item === items[i])) return items;
  return next.map((item, order) => (item.order === order ? item : { ...item, order }));
}

function updateTree(
  items: EditableElement[],
  change: (siblings: EditableElement[]) => EditableElement[],
): EditableElement[] {
  const children = items.map((item) => {
    if (!isGroup(item)) return item;
    const elements = updateTree(item.elements, change);
    if (elements === item.elements) return item;
    // 图示的备用文字来自原文件，删除最后一个子元素后不能让旧文字重新出现。
    if (item.type === "diagram")
      return { ...item, elements: elements as typeof item.elements, textList: [] };
    return { ...item, elements };
  });
  return ordered(items, change(children));
}

export function insertionPrefix(version: number) {
  return "insert-" + version;
}

function groupSiblings(
  siblings: EditableElement[],
  ids: Set<string>,
  groupUid: string,
): EditableElement[] {
  const members = siblings.filter((item) => ids.has(item.uid));
  if (members.length < 2) return siblings;
  const box = unionBounds(members);
  const children = members.map((item, order) => ({
    ...item,
    left: item.left - box.left,
    top: item.top - box.top,
    order,
  }));
  const group: EditableElement = {
    type: "group",
    id: groupUid,
    uid: groupUid,
    order: 0,
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    rotate: 0,
    isFlipH: false,
    isFlipV: false,
    elements: children,
  };
  let inserted = false;
  const result: EditableElement[] = [];
  for (const item of siblings) {
    if (!ids.has(item.uid)) {
      result.push(item);
      continue;
    }
    if (!inserted) {
      result.push(group);
      inserted = true;
    }
  }
  return result;
}

function moveSibling(siblings: EditableElement[], uid: string, targetIndex: number) {
  const from = siblings.findIndex((item) => item.uid === uid);
  if (from < 0) return siblings;
  const to = clamp(targetIndex, 0, siblings.length - 1);
  if (from === to) return siblings;
  const next = siblings.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

function updateSlide(slide: EditableSlide, command: EditorCommand, version: number) {
  const items = slide.elements;
  let elements: EditableElement[];
  switch (command.type) {
    case "UPDATE_SLIDE_FILL":
      if (slide.fill === command.fill) return slide;
      return { ...slide, fill: command.fill };
    case "UPDATE_SLIDE_NOTE":
      if ((slide.note ?? "") === command.note) return slide;
      return { ...slide, note: command.note };
    case "INSERT_ELEMENTS":
      elements = ordered(items, [
        ...items,
        ...normalizeElements(command.elements, insertionPrefix(version)),
      ]);
      break;
    case "DELETE_ELEMENTS": {
      const ids = new Set(command.ids);
      elements = updateTree(items, (siblings) => siblings.filter((item) => !ids.has(item.uid)));
      break;
    }
    case "GROUP_ELEMENTS": {
      const ids = new Set(command.ids);
      const groupUid = command.groupUid ?? "group-" + version;
      elements = updateTree(items, (siblings) => groupSiblings(siblings, ids, groupUid));
      break;
    }
    case "UNGROUP_ELEMENTS": {
      const ids = new Set(command.ids);
      elements = updateTree(items, (siblings) =>
        siblings.flatMap((item) => {
          if (ids.has(item.uid) && canEnter(item)) return expandGroup(item);
          return [item];
        }),
      );
      break;
    }
    case "REORDER_ZINDEX": {
      const ids = new Set(command.ids);
      elements = updateTree(items, (siblings) => reorder(siblings, ids, command.action));
      break;
    }
    case "REORDER_ELEMENT":
      elements = updateTree(items, (siblings) => moveSibling(siblings, command.uid, command.index));
      break;
    case "UPDATE_ELEMENT_PROPS":
      elements = updateTree(items, (siblings) =>
        siblings.map((item) => (item.uid === command.uid ? patch(item, command.props) : item)),
      );
      break;
    case "SET_ELEMENT_LOCKED":
      elements = updateTree(items, (siblings) =>
        siblings.map((item) =>
          item.uid === command.uid ? patch(item, { locked: command.locked }) : item,
        ),
      );
      break;
    case "UPDATE_ELEMENTS_GEOMETRY": {
      const byId = new Map(command.updates.map((update) => [update.uid, update]));
      elements = updateTree(items, (siblings) =>
        siblings.map((item) => {
          const update = byId.get(item.uid);
          return update ? patch(item, update) : item;
        }),
      );
      break;
    }
    case "UPDATE_CHART":
      elements = updateTree(items, (siblings) =>
        siblings.map((item) => {
          if (item.uid !== command.uid || item.type !== "chart" || item.locked) return item;
          const next = updateChartElement(item, command.patch);
          return next === item ? item : { ...next, uid: item.uid };
        }),
      );
      break;
    case "UPDATE_TABLE_CELL":
      elements = updateTree(items, (siblings) =>
        siblings.map((item) =>
          item.uid === command.uid && item.type === "table"
            ? ({
                ...updateTableCell(item, command.row, command.col, command.patch),
                uid: item.uid,
              } as EditableElement)
            : item,
        ),
      );
      break;
    case "INSERT_TABLE_ROW":
      elements = updateTree(items, (siblings) =>
        siblings.map((item) =>
          item.uid === command.uid && item.type === "table"
            ? ({ ...insertTableRow(item, command.index), uid: item.uid } as EditableElement)
            : item,
        ),
      );
      break;
    case "DELETE_TABLE_ROW":
      elements = updateTree(items, (siblings) =>
        siblings.map((item) =>
          item.uid === command.uid && item.type === "table"
            ? ({ ...deleteTableRow(item, command.index), uid: item.uid } as EditableElement)
            : item,
        ),
      );
      break;
    case "INSERT_TABLE_COL":
      elements = updateTree(items, (siblings) =>
        siblings.map((item) =>
          item.uid === command.uid && item.type === "table"
            ? ({ ...insertTableCol(item, command.index), uid: item.uid } as EditableElement)
            : item,
        ),
      );
      break;
    case "DELETE_TABLE_COL":
      elements = updateTree(items, (siblings) =>
        siblings.map((item) =>
          item.uid === command.uid && item.type === "table"
            ? ({ ...deleteTableCol(item, command.index), uid: item.uid } as EditableElement)
            : item,
        ),
      );
      break;
    case "RESIZE_TABLE_TRACK":
      elements = updateTree(items, (siblings) =>
        siblings.map((item) =>
          item.uid === command.uid && item.type === "table"
            ? ({
                ...resizeTableTrack(item, command.axis, command.index, command.size),
                uid: item.uid,
              } as EditableElement)
            : item,
        ),
      );
      break;
    case "MERGE_TABLE_CELLS":
      elements = updateTree(items, (siblings) =>
        siblings.map((item) =>
          item.uid === command.uid && item.type === "table"
            ? ({ ...mergeTableCells(item, command.range), uid: item.uid } as EditableElement)
            : item,
        ),
      );
      break;
    case "SPLIT_TABLE_CELL":
      elements = updateTree(items, (siblings) =>
        siblings.map((item) =>
          item.uid === command.uid && item.type === "table"
            ? ({
                ...splitTableCell(item, command.row, command.col),
                uid: item.uid,
              } as EditableElement)
            : item,
        ),
      );
      break;
    default:
      return slide;
  }
  return elements === items ? slide : { ...slide, elements };
}

function availableSlideId(slides: EditableSlide[], version: number, requested?: string) {
  const used = new Set(slides.map((slide) => slide.slideId));
  if (requested && !used.has(requested)) return requested;
  const base = "new-" + version;
  let id = base;
  for (let i = 1; used.has(id); i++) id = base + "-" + i;
  return id;
}

function editorSlideText(slide: EditableSlide) {
  const text = [extractSlideText(slide)];
  function visit(items: EditableElement[]) {
    for (const item of items) {
      if (isGroup(item)) visit(item.elements);
      if (item.type !== "chart" || !("data" in item)) continue;
      for (const series of item.data) {
        text.push(series.key);
        for (const { x, y } of series.values) {
          const label = "xlabels" in series ? (series.xlabels[x] ?? x) : x;
          text.push(String(label), String(y));
        }
      }
    }
  }
  visit(slide.elements);
  return text.filter(Boolean).join("\n");
}

export function applyCommand(
  doc: EditablePresentation,
  command: EditorCommand,
  version: number,
): EditablePresentation {
  const slides = doc.slides.slice();
  const texts = [...doc.slideTexts];
  if (command.type === "ADD_SLIDE") {
    const slideId = availableSlideId(slides, version, command.slide.slideId);
    const slide = normalizeSlide({ ...command.slide, slideId }, slideId);
    const at = clamp(command.index ?? slides.length, 0, slides.length);
    slides.splice(at, 0, slide);
    texts.splice(at, 0, editorSlideText(slide));
    return { ...doc, slides, slideTexts: texts };
  }
  const index = slides.findIndex((slide) => slide.slideId === command.slideId);
  if (index < 0) return doc;
  const current = slides[index];
  switch (command.type) {
    case "DELETE_SLIDE":
      if (slides.length === 1) return doc;
      slides.splice(index, 1);
      texts.splice(index, 1);
      break;
    case "REPLACE_SLIDE": {
      const replacement = normalizeSlide(
        { ...command.slide, slideId: current.slideId },
        current.slideId,
      );
      slides[index] = replacement;
      texts[index] = editorSlideText(replacement);
      break;
    }
    case "DUPLICATE_SLIDE":
      slides.splice(
        index + 1,
        0,
        normalizeSlide({ ...current, slideId: undefined }, availableSlideId(slides, version)),
      );
      texts.splice(index + 1, 0, texts[index]);
      break;
    case "REORDER_SLIDE": {
      const at = clamp(command.index, 0, slides.length - 1);
      if (at === index) return doc;
      slides.splice(at, 0, ...slides.splice(index, 1));
      texts.splice(at, 0, ...texts.splice(index, 1));
      break;
    }
    default: {
      const slide = updateSlide(current, command, version);
      if (current === slide) return doc;
      slides[index] = slide;
      if (
        command.type === "UPDATE_ELEMENTS_GEOMETRY" ||
        command.type === "UPDATE_SLIDE_FILL" ||
        command.type === "UPDATE_SLIDE_NOTE"
      )
        return { ...doc, slides };
      texts[index] = editorSlideText(slide);
    }
  }
  return { ...doc, slides, slideTexts: texts };
}
