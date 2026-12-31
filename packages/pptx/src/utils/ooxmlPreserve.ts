import type { Element } from "@xmldom/xmldom";
import { DOMParser, XMLSerializer } from "@xmldom/xmldom";
import JSZip from "jszip";
import type { PptxElement, PptxSlideData } from "../types.js";
import type { ChartElement } from "./chartEdit.js";
import { applyChartOoxml, CHART_NS } from "./chartOoxml.js";
import { inferImageMime } from "./imageMime.js";

const P14_NS = "http://schemas.microsoft.com/office/powerpoint/2010/main";
const P_NS = "http://schemas.openxmlformats.org/presentationml/2006/main";
const R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const A_NS = "http://schemas.openxmlformats.org/drawingml/2006/main";
const MC_NS = "http://schemas.openxmlformats.org/markup-compatibility/2006";
const A14_NS = "http://schemas.microsoft.com/office/drawing/2010/main";
const M_NS = "http://schemas.openxmlformats.org/officeDocument/2006/math";

function parseXmlDoc(xml: string): Element | null {
  try {
    const doc = new DOMParser({
      onError(level) {
        if (level === "fatalError") throw new Error("XML 解析失败");
      },
    }).parseFromString(xml, "application/xml");
    if (!doc.documentElement || doc.doctype) return null;
    return doc.documentElement;
  } catch {
    return null;
  }
}

type MathElement = Extract<PptxElement, { type: "math" }>;
type MediaElement = Extract<PptxElement, { type: "audio" | "video" }>;

function collectNativeElements(slide: PptxSlideData) {
  const charts: ChartElement[] = [];
  const math: MathElement[] = [];
  const media: MediaElement[] = [];
  function visit(elements: readonly PptxElement[]) {
    for (const item of elements) {
      if (item.type === "chart") charts.push(item);
      if (item.type === "math") math.push(item);
      if (item.type === "audio" || item.type === "video") media.push(item);
      if (item.type === "group" || item.type === "diagram") visit(item.elements);
    }
  }
  visit(slide.elements);
  return { charts, math, media };
}

function hasDanglingRelAttr(node: Element): boolean {
  if (
    node.getAttribute("r:embed") ||
    node.getAttribute("r:link") ||
    node.getAttribute("r:id") ||
    node.getAttributeNS(R_NS, "embed") ||
    node.getAttributeNS(R_NS, "link") ||
    node.getAttributeNS(R_NS, "id")
  ) {
    return true;
  }
  for (const child of Array.from(node.children)) {
    if (hasDanglingRelAttr(child)) return true;
  }
  return false;
}

function stripDanglingFallbacks(root: Element) {
  // 剥离 mc:Fallback 中引用旧包 rId 的回退图，避免写回新 PPTX 时因悬空关系导致 PowerPoint 报损坏。
  for (const fallback of Array.from(root.getElementsByTagNameNS(MC_NS, "Fallback"))) {
    if (hasDanglingRelAttr(fallback)) {
      fallback.parentNode?.removeChild(fallback);
    }
  }
}

function containsOmml(node: Element): boolean {
  return (
    node.getElementsByTagNameNS(M_NS, "oMath").length > 0 ||
    node.getElementsByTagNameNS(M_NS, "oMathPara").length > 0 ||
    node.getElementsByTagNameNS(A14_NS, "m").length > 0
  );
}

function ensureNamespaces(node: Element) {
  const required: [string, string][] = [
    ["xmlns:p", P_NS],
    ["xmlns:a", A_NS],
    ["xmlns:mc", MC_NS],
    ["xmlns:a14", A14_NS],
    ["xmlns:m", M_NS],
  ];
  for (const [attr, uri] of required) {
    if (!node.getAttribute(attr)) node.setAttributeNS("http://www.w3.org/2000/xmlns/", attr, uri);
  }
}

interface MathShape {
  id: string;
  xml: string;
  fallback: string;
}

function extractMathShapes(slideRoot: Element) {
  const results: MathShape[] = [];
  const serializer = new XMLSerializer();
  for (const sp of Array.from(slideRoot.getElementsByTagNameNS(P_NS, "sp"))) {
    if (!containsOmml(sp)) continue;
    const cNvPr = sp.getElementsByTagNameNS(P_NS, "cNvPr")[0];
    const id = cNvPr?.getAttribute("id")?.trim() ?? "";
    const clone = sp.cloneNode(true) as Element;
    stripDanglingFallbacks(clone);
    ensureNamespaces(clone);
    const choice = sp.parentNode as Element;
    const alternate = choice.localName === "Choice" ? (choice.parentNode as Element) : null;
    const fallback = alternate?.getElementsByTagNameNS(MC_NS, "Fallback")[0];
    const text = Array.from(
      fallback?.getElementsByTagNameNS(A_NS, "t") ?? [],
      (run) => run.textContent,
    ).join("");
    results.push({ id, xml: serializer.serializeToString(clone), fallback: text });
  }
  return results;
}

function resolveZipTarget(baseDir: string, target: string): string {
  const cleaned = target.replace(/^\/+/, "");
  if (target.startsWith("/")) return cleaned;
  const parts = `${baseDir}${cleaned}`.split("/");
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") stack.pop();
    else stack.push(part);
  }
  return stack.join("/");
}

async function resolveSlidePaths(zip: JSZip): Promise<string[]> {
  const presFile = zip.file("ppt/presentation.xml");
  const relsFile = zip.file("ppt/_rels/presentation.xml.rels");
  if (!presFile || !relsFile) return [];

  const presRoot = parseXmlDoc(await presFile.async("string"));
  const relsRoot = parseXmlDoc(await relsFile.async("string"));
  if (!presRoot || !relsRoot) return [];

  const relTargets = new Map<string, string>();
  for (const rel of Array.from(relsRoot.children)) {
    const id = rel.getAttribute("Id");
    const target = rel.getAttribute("Target");
    if (id && target) relTargets.set(id, resolveZipTarget("ppt/", target));
  }

  const paths: string[] = [];
  for (const sldId of Array.from(presRoot.getElementsByTagNameNS(P_NS, "sldId"))) {
    const rId = sldId.getAttributeNS(R_NS, "id") || sldId.getAttribute("r:id");
    const path = rId ? relTargets.get(rId) : undefined;
    if (path) paths.push(path);
  }
  return paths;
}

function matchShapes<T extends { id: string }, S extends { id: string }>(items: T[], shapes: S[]) {
  const byId = new Map<string, S>();
  for (const shape of shapes) {
    if (shape.id && !byId.has(shape.id)) byId.set(shape.id, shape);
  }

  // 先保留所有精确匹配，避免缺少 ID 的元素按顺序取走后续元素的原生数据。
  const remaining = new Set(shapes);
  const matches = items.map((item) => {
    const shape = byId.get(String(item.id));
    if (shape && remaining.delete(shape)) return shape;
  });
  const queue = remaining.values();
  return items.map((item, index) => ({ item, shape: matches[index] ?? queue.next().value }));
}

function extractMediaShapes(root: Element) {
  const shapes = [];
  for (const pic of Array.from(root.getElementsByTagNameNS(P_NS, "pic"))) {
    if (
      !pic.getElementsByTagNameNS(A_NS, "audioFile").length &&
      !pic.getElementsByTagNameNS(A_NS, "videoFile").length &&
      !pic.getElementsByTagNameNS(P14_NS, "media").length
    )
      continue;

    const id = pic.getElementsByTagNameNS(P_NS, "cNvPr")[0]?.getAttribute("id")?.trim() ?? "";
    const fill = pic.getElementsByTagNameNS(P_NS, "blipFill")[0];
    const blip = fill?.getElementsByTagNameNS(A_NS, "blip")[0];
    shapes.push({ id, embed: blip?.getAttributeNS(R_NS, "embed") });
  }
  return shapes;
}

async function slideTargets(zip: JSZip, path: string) {
  const dir = path.slice(0, path.lastIndexOf("/") + 1);
  const rels = zip.file(dir + "_rels/" + path.slice(dir.length) + ".rels");
  const targets = { images: new Map<string, string>(), charts: new Map<string, string>() };
  if (!rels) return targets;
  const relations = parseXmlDoc(await rels.async("string"));
  for (const rel of Array.from(relations?.children ?? [])) {
    const id = rel.getAttribute("Id");
    const target = rel.getAttribute("Target");
    if (!id || !target || rel.getAttribute("TargetMode") === "External") continue;
    const type = rel.getAttribute("Type");
    if (type?.endsWith("/image")) targets.images.set(id, resolveZipTarget(dir, target));
    if (type?.endsWith("/chart")) targets.charts.set(id, resolveZipTarget(dir, target));
  }
  return targets;
}

async function attachCharts(
  zip: JSZip,
  root: Element,
  items: ChartElement[],
  charts: Map<string, string>,
) {
  const shapes = [];
  for (const frame of Array.from(root.getElementsByTagNameNS(P_NS, "graphicFrame"))) {
    const chart = frame.getElementsByTagNameNS(CHART_NS, "chart")[0];
    if (!chart) continue;
    const id = frame.getElementsByTagNameNS(P_NS, "cNvPr")[0]?.getAttribute("id")?.trim() ?? "";
    shapes.push({ id, rel: chart.getAttributeNS(R_NS, "id") });
  }
  for (const { item, shape } of matchShapes(items, shapes)) {
    const target = shape?.rel && charts.get(shape.rel);
    const file = target && zip.file(target);
    if (!file) continue;
    const chart = parseXmlDoc(await file.async("string"));
    if (chart) applyChartOoxml(item, chart);
  }
}

async function attachMediaPosters(
  zip: JSZip,
  root: Element,
  items: MediaElement[],
  images: Map<string, string>,
) {
  for (const { item, shape } of matchShapes(items, extractMediaShapes(root))) {
    const target = shape?.embed && images.get(shape.embed);
    if (!target) continue;
    const type = inferImageMime(target);
    const file = zip.file(target);
    if (!type || !file) continue;
    const bytes = await file.async("arraybuffer").catch(() => undefined);
    if (bytes?.byteLength) item.posterBlob = URL.createObjectURL(new Blob([bytes], { type }));
  }
}

export async function attachPreservedNativeOoxml(
  buffer: ArrayBuffer,
  slides: PptxSlideData[],
): Promise<void> {
  const targets = slides.map(collectNativeElements);
  if (!targets.some(({ charts, math, media }) => charts.length || math.length || media.length))
    return;

  const zip = await JSZip.loadAsync(buffer);
  const slidePaths = await resolveSlidePaths(zip);

  for (const [i, { charts, math, media }] of targets.entries()) {
    if (!charts.length && !math.length && !media.length) continue;
    const path = slidePaths[i] ?? `ppt/slides/slide${i + 1}.xml`;
    const file = zip.file(path);
    if (!file) continue;

    const root = parseXmlDoc(await file.async("string"));
    if (!root) continue;
    if (charts.length || media.length) {
      const relations = await slideTargets(zip, path);
      if (charts.length) await attachCharts(zip, root, charts, relations.charts);
      if (media.length) await attachMediaPosters(zip, root, media, relations.images);
    }
    if (!math.length) continue;
    for (const { item, shape } of matchShapes(math, extractMathShapes(root))) {
      if (!shape) continue;
      item.rawOoxml = shape.xml;
      if (!item.text && shape.fallback) item.text = shape.fallback;
    }
  }
}
