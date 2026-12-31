import type { Element } from "@xmldom/xmldom";
import { DOMParser, XMLSerializer } from "@xmldom/xmldom";
import JSZip from "jszip";
import type { GradientFill, PatternFill } from "pptxtojson";
import type { EditableElement } from "../../types.js";
import { normalizeColor } from "../htmlToRuns.js";
import { hasCjkChar, isEastAsianFont, resolveExportFonts } from "./fonts.js";
import type { LoadedMedia } from "./media.js";

export const P = "http://schemas.openxmlformats.org/presentationml/2006/main";
export const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const A = "http://schemas.openxmlformats.org/drawingml/2006/main";
const P14 = "http://schemas.microsoft.com/office/powerpoint/2010/main";

export interface RawOoxmlPatch {
  xml: string;
  left: number;
  top: number;
  width: number;
  height: number;
  rotate?: number;
  isFlipH?: boolean;
  isFlipV?: boolean;
}

export type ObjectPatch = {
  target: "object";
  markerName: string;
  restoreName: string;
  gradient?: Gradient;
  mask?: string;
  media?: LoadedMedia;
  chart?: (zip: JSZip, frame: Element, rels: Element) => Promise<void>;
  rawOoxml?: RawOoxmlPatch;
};
export type SlidePatch = { slideNumber: number } & (
  | { target: "background"; gradient: Gradient }
  | ObjectPatch
  | {
      target: "group";
      markerName: string;
      group: Extract<EditableElement, { type: "group" }>;
      children: string[];
    }
);

export function parseXml(xml: string) {
  const doc = new DOMParser({
    onError(level, message) {
      if (level !== "warning") throw new Error(message);
    },
  }).parseFromString(xml, "application/xml");
  if (!doc.documentElement || doc.doctype) throw new Error("演示文稿 XML 无效");
  return doc.documentElement;
}

export async function readXml(zip: JSZip, path: string) {
  const file = zip.file(path);
  if (!file) throw new Error("演示文稿缺少部件 " + path);
  return parseXml(await file.async("string"));
}

export function serialize(root: Element) {
  return new XMLSerializer().serializeToString(root.ownerDocument!);
}

export function append(parent: Element, name: string, attrs: Record<string, string | number> = {}) {
  let ns = parent.namespaceURI;
  if (name.startsWith("a:")) ns = A;
  if (name.startsWith("p:")) ns = P;
  if (name.startsWith("p14:")) ns = P14;
  const el = parent.ownerDocument!.createElementNS(ns, name);
  for (const [key, value] of Object.entries(attrs)) {
    if (key.startsWith("r:")) el.setAttributeNS(R, key, String(value));
    else el.setAttribute(key, String(value));
  }
  parent.appendChild(el);
  return el;
}

export function nextRelId(rels: Element) {
  const ids = new Set(Array.from(rels.children, (child) => child.getAttribute("Id")));
  let n = 1;
  while (ids.has("rId" + n)) n++;
  return "rId" + n;
}

type Gradient = (props: Element) => Element;

export function buildGradient(fill: GradientFill): Gradient | null {
  const rawStops = fill.value.colors
    .map((stop, index) => {
      const parsedPos = Number.parseFloat(stop.pos);
      const posPct = Number.isFinite(parsedPos)
        ? Math.max(0, Math.min(100, parsedPos))
        : (index / Math.max(1, fill.value.colors.length - 1)) * 100;
      const color = normalizeColor(stop.color);
      return color ? { pos: Math.round(posPct * 1000), color } : null;
    })
    .filter(
      (item): item is { pos: number; color: NonNullable<ReturnType<typeof normalizeColor>> } =>
        Boolean(item),
    )
    .sort((a, b) => a.pos - b.pos);

  if (!rawStops.length) return null;

  return (props) => {
    const gradient = append(props, "a:gradFill", { flip: "none", rotWithShape: 1 });
    const stops = append(gradient, "a:gsLst");
    for (const { pos, color } of rawStops) {
      const stop = append(stops, "a:gs", { pos });
      const rgb = append(stop, "a:srgbClr", { val: color.color });
      const alpha = Math.round((100 - color.transparency) * 1000);
      if (alpha < 100000) append(rgb, "a:alpha", { val: alpha });
    }
    if (fill.value.path && fill.value.path !== "line") {
      const path = append(gradient, "a:path", {
        path: fill.value.path === "rect" ? "rect" : "circle",
      });
      append(path, "a:fillToRect", { l: 50000, t: 50000, r: 50000, b: 50000 });
    } else {
      const rot = Number.isFinite(fill.value.rot) ? fill.value.rot : 0;
      const ang = Math.round((((rot % 360) + 360) % 360) * 60000);
      append(gradient, "a:lin", { ang, scaled: 0 });
    }
    return gradient;
  };
}

export function buildPattern(fill: PatternFill): Gradient | null {
  const prst = fill.value.type?.trim();
  if (!prst || !/^[a-zA-Z0-9]+$/.test(prst)) return null;
  const fg = normalizeColor(fill.value.foregroundColor);
  const bg = normalizeColor(fill.value.backgroundColor);
  if (!fg && !bg) return null;

  return (props) => {
    const pattern = append(props, "a:pattFill", { prst });
    const addColor = (tag: "a:fgClr" | "a:bgClr", color: NonNullable<typeof fg>) => {
      const rgb = append(append(pattern, tag), "a:srgbClr", { val: color.color });
      const alpha = Math.round((100 - color.transparency) * 1000);
      if (alpha < 100000) append(rgb, "a:alpha", { val: alpha });
    };
    if (fg) addColor("a:fgClr", fg);
    if (bg) addColor("a:bgClr", bg);
    return pattern;
  };
}

function child(parent: Element, name: string) {
  return Array.from(parent.children).find((node) => node.tagName === name);
}

function replaceGradient(props: Element, build: Gradient) {
  const fill = child(props, "a:solidFill") ?? child(props, "a:noFill");
  const next =
    fill ??
    Array.from(props.children).find(
      (el) => !["a:xfrm", "a:prstGeom", "a:custGeom"].includes(el.tagName),
    );
  const gradient = build(props);
  if (next) props.insertBefore(gradient, next);
  if (fill) props.removeChild(fill);
}

function patchBackground(tree: Element, gradient: Gradient) {
  const content = tree.parentNode as Element;
  let bg = child(content, "p:bg");
  if (!bg) {
    bg = append(content, "p:bg");
    content.insertBefore(bg, tree);
  }
  const props = child(bg, "p:bgPr") ?? append(bg, "p:bgPr");
  replaceGradient(props, gradient);
}

function wrapGroup(
  tree: Element,
  patch: Extract<SlidePatch, { target: "group" }>,
  nodes: Map<string, Element[]>,
  id: number,
) {
  const members = patch.children.flatMap((key) => nodes.get(key) ?? []);
  if (!members.length) return;
  const { group } = patch;
  const wrapper = append(tree, "p:grpSp");
  tree.insertBefore(wrapper, members[0]);
  const nv = append(wrapper, "p:nvGrpSpPr");
  append(nv, "p:cNvPr", { id, name: group.name || "组合" });
  append(nv, "p:cNvGrpSpPr");
  append(nv, "p:nvPr");
  const transform = append(append(wrapper, "p:grpSpPr"), "a:xfrm", {
    rot: Math.round((group.rotate || 0) * 60000),
    flipH: Number(!!group.isFlipH),
    flipV: Number(!!group.isFlipV),
  });
  // 子元素已是组合内的局部坐标，两个坐标系仅平移，避免重复缩放。
  const emu = (points: number) => Math.round(points * 12700);
  const extent = { cx: emu(group.width), cy: emu(group.height) };
  append(transform, "a:off", { x: emu(group.left), y: emu(group.top) });
  append(transform, "a:ext", extent);
  append(transform, "a:chOff", { x: 0, y: 0 });
  append(transform, "a:chExt", extent);
  for (const member of members) wrapper.appendChild(member);
  nodes.set(patch.markerName, [wrapper]);
}

function embedMedia(
  zip: JSZip,
  rels: Element,
  types: Element,
  pic: Element,
  media: LoadedMedia,
  index: number,
) {
  const { kind, bytes, ext, mime } = media;
  const filename = `media_kit_${index}.${ext}`;
  zip.file("ppt/media/" + filename, bytes);
  const existing = Array.from(types.children).find(
    (el) => el.getAttribute("Extension")?.toLowerCase() === ext,
  );
  if (!existing) append(types, "Default", { Extension: ext, ContentType: mime });
  else if (existing.getAttribute("ContentType") !== mime)
    append(types, "Override", { PartName: "/ppt/media/" + filename, ContentType: mime });
  function link(Type: string) {
    const Id = nextRelId(rels);
    append(rels, "Relationship", { Id, Type, Target: "../media/" + filename });
    return Id;
  }
  const nv = child(pic, "p:nvPicPr")!;
  append(child(nv, "p:cNvPr")!, "a:hlinkClick", { action: "ppaction://media" });
  const props = child(nv, "p:nvPr")!;
  append(props, `a:${kind}File`, { "r:link": link(R + "/" + kind) });
  const extension = append(append(props, "p:extLst"), "p:ext", {
    uri: "{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}",
  });
  append(extension, "p14:media", {
    "r:embed": link("http://schemas.microsoft.com/office/2007/relationships/media"),
  });
}

function replaceWithRawOoxml(
  placeholder: Element,
  raw: RawOoxmlPatch,
  restoreName: string,
): Element | null {
  const doc = placeholder.ownerDocument;
  const parent = placeholder.parentNode;
  if (!doc || !parent) return null;

  let source: Element;
  try {
    source = parseXml(raw.xml);
  } catch {
    return null;
  }

  const imported = doc.importNode(source, true) as Element;
  const oldId = placeholder.getElementsByTagNameNS(P, "cNvPr")[0]?.getAttribute("id");
  const cNvPr = imported.getElementsByTagNameNS(P, "cNvPr")[0];
  if (cNvPr) {
    if (oldId) cNvPr.setAttribute("id", oldId);
    cNvPr.setAttribute("name", restoreName);
  }

  const spPr = child(imported, "p:spPr") ?? append(imported, "p:spPr");
  let xfrm = child(spPr, "a:xfrm");
  if (!xfrm) {
    xfrm = append(spPr, "a:xfrm");
    if (spPr.firstChild && spPr.firstChild !== xfrm) spPr.insertBefore(xfrm, spPr.firstChild);
  }
  const rot = Math.round(((((raw.rotate ?? 0) % 360) + 360) % 360) * 60000);
  if (rot) xfrm.setAttribute("rot", String(rot));
  else xfrm.removeAttribute("rot");
  if (raw.isFlipH) xfrm.setAttribute("flipH", "1");
  else xfrm.removeAttribute("flipH");
  if (raw.isFlipV) xfrm.setAttribute("flipV", "1");
  else xfrm.removeAttribute("flipV");

  const emu = (points: number) => Math.round(points * 12700);
  const off = child(xfrm, "a:off") ?? append(xfrm, "a:off");
  off.setAttribute("x", String(emu(raw.left)));
  off.setAttribute("y", String(emu(raw.top)));
  const ext = child(xfrm, "a:ext") ?? append(xfrm, "a:ext");
  ext.setAttribute("cx", String(Math.max(1, emu(raw.width))));
  ext.setAttribute("cy", String(Math.max(1, emu(raw.height))));

  // PowerPoint 在形状树层选择公式或回退内容，裸 p:sp 会被重新解析为普通形状。
  const mc = "http://schemas.openxmlformats.org/markup-compatibility/2006";
  const wrapper = doc.createElementNS(mc, "mc:AlternateContent");
  wrapper.setAttribute("xmlns:a14", "http://schemas.microsoft.com/office/drawing/2010/main");
  parent.replaceChild(wrapper, placeholder);
  append(wrapper, "mc:Choice", { Requires: "a14" }).appendChild(imported);
  const fallback = append(wrapper, "mc:Fallback");
  const picture = child(placeholder, "p:blipFill");
  if (picture) {
    const shape = append(fallback, "p:sp");
    const nv = append(shape, "p:nvSpPr");
    append(nv, "p:cNvPr", { id: oldId || "1", name: restoreName });
    append(nv, "p:cNvSpPr");
    append(nv, "p:nvPr");
    const props = append(shape, "p:spPr");
    props.appendChild(xfrm.cloneNode(true));
    append(append(props, "a:prstGeom", { prst: "rect" }), "a:avLst");
    const fill = append(props, "a:blipFill");
    for (const node of Array.from(picture.children)) fill.appendChild(node);
  } else {
    placeholder.getElementsByTagNameNS(P, "cNvPr")[0].setAttribute("name", restoreName);
    const original = child(placeholder, "p:spPr");
    const position = original && child(original, "a:xfrm");
    if (position) original.replaceChild(xfrm.cloneNode(true), position);
    fallback.appendChild(placeholder);
  }
  return wrapper;
}

export async function applyOoxmlPatches(
  buffer: ArrayBuffer,
  patches: SlidePatch[],
  slideCount: number,
) {
  const zip = await JSZip.loadAsync(buffer);
  const bySlide = new Map<number, SlidePatch[]>();
  for (const patch of patches) {
    const list = bySlide.get(patch.slideNumber) ?? [];
    list.push(patch);
    bySlide.set(patch.slideNumber, list);
  }
  let types: Element | undefined;
  let mediaIndex = 0;
  for (let n = 1; n <= slideCount; n++) {
    const path = `ppt/slides/slide${n}.xml`;
    const relPath = `ppt/slides/_rels/slide${n}.xml.rels`;
    const root = await readXml(zip, path);
    const tree = root.getElementsByTagNameNS(P, "spTree")[0];
    const nodes = new Map<string, Element[]>();
    let rels: Element | undefined;
    let id = 1;
    for (const node of Array.from(tree.children)) {
      const nv = node.getElementsByTagNameNS(P, "cNvPr")[0];
      if (!nv || node.tagName === "p:nvGrpSpPr") continue;
      // pptxgenjs 的表格编号可能与形状重叠，统一分配页内编号。
      nv.setAttribute("id", String(++id));
      const key = nv.getAttribute("name") ?? "";
      const list = nodes.get(key) ?? [];
      list.push(node);
      nodes.set(key, list);
    }
    for (const patch of bySlide.get(n) ?? []) {
      if (patch.target === "background") {
        patchBackground(tree, patch.gradient);
        continue;
      }
      if (patch.target === "group") {
        wrapGroup(tree, patch, nodes, ++id);
        continue;
      }
      const targets = nodes.get(patch.markerName) ?? [];
      if (patch.chart && !targets.length) throw new Error("无法定位待写入的图表");
      const updatedTargets: Element[] = [];
      for (const node of targets) {
        if (patch.rawOoxml) {
          const replaced = replaceWithRawOoxml(node, patch.rawOoxml, patch.restoreName);
          if (replaced) {
            updatedTargets.push(replaced);
            continue;
          }
        }
        updatedTargets.push(node);
        node.getElementsByTagNameNS(P, "cNvPr")[0].setAttribute("name", patch.restoreName);
        const props = child(node, "p:spPr");
        if (props && patch.gradient) replaceGradient(props, patch.gradient);
        if (props && patch.mask) {
          const geom = child(props, "a:prstGeom") ?? append(props, "a:prstGeom");
          geom.setAttribute("prst", patch.mask);
          while (geom.firstChild) geom.removeChild(geom.firstChild);
          append(geom, "a:avLst");
        }
        if (patch.chart) {
          rels ??= await readXml(zip, relPath);
          await patch.chart(zip, node, rels);
        }
        if (patch.media) {
          types ??= await readXml(zip, "[Content_Types].xml");
          rels ??= await readXml(zip, relPath);
          embedMedia(zip, rels, types, node, patch.media, ++mediaIndex);
        }
      }
      if (updatedTargets.length) nodes.set(patch.markerName, updatedTargets);
    }
    // 空线条会让 PowerPoint 套用默认边框色。
    for (const line of Array.from(root.getElementsByTagNameNS(A, "ln"))) {
      if (!line.children.length) append(line, "a:noFill");
    }
    // pptxgenjs 将 OOXML 标准预设 foldedCorner 拼错为 folderCorner，导致 WPS/PowerPoint 退化为矩形。
    for (const geom of Array.from(root.getElementsByTagNameNS(A, "prstGeom"))) {
      if (geom.getAttribute("prst") === "folderCorner") geom.setAttribute("prst", "foldedCorner");
    }
    // pptxgenjs 仅写入 <a:latin>，含中文或东亚字体时补齐 <a:ea>，避免 PowerPoint 退回默认字体。
    for (const run of Array.from(root.getElementsByTagNameNS(A, "r"))) {
      const rPr = child(run, "a:rPr");
      if (!rPr || child(rPr, "a:ea")) continue;
      const latin = child(rPr, "a:latin");
      const latinFace = latin?.getAttribute("typeface")?.trim();
      if (!latinFace) continue;
      const textNode = child(run, "a:t");
      const runText = textNode?.textContent ?? "";
      const isCjk = hasCjkChar(runText);
      if (!isCjk && !isEastAsianFont(latinFace)) continue;
      const eaFace = resolveExportFonts(latinFace)?.ea ?? latinFace;
      append(rPr, "a:ea", { typeface: eaFace });
      if (isCjk) {
        const lang = rPr.getAttribute("lang");
        if (!lang || lang === "en-US") rPr.setAttribute("lang", "zh-CN");
      }
    }
    zip.file(path, serialize(root));
    if (rels) zip.file(relPath, serialize(rels));
  }
  if (zip.file("[Content_Types].xml")) {
    types ??= await readXml(zip, "[Content_Types].xml");
    // pptxgenjs 按页数声明母版，但多页可以共用同一份母版文件。
    for (const entry of Array.from(types.children)) {
      const part = entry.getAttribute("PartName");
      if (part?.startsWith("/ppt/slideMasters/") && !zip.file(part.slice(1)))
        types.removeChild(entry);
    }

    zip.file("[Content_Types].xml", serialize(types));
  }
  return zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
}
