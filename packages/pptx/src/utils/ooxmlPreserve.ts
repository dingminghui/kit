import type { Element } from "@xmldom/xmldom";
import { DOMParser, XMLSerializer } from "@xmldom/xmldom";
import JSZip from "jszip";
import type { PptxElement, PptxSlideData } from "../types.js";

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

function hasMathElement(elements: readonly PptxElement[]): boolean {
  for (const item of elements) {
    if (item.type === "math") return true;
    if ((item.type === "group" || item.type === "diagram") && hasMathElement(item.elements)) {
      return true;
    }
  }
  return false;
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

function attachMathXmlToElements(
  elements: PptxElement[],
  byId: Map<string, MathShape>,
  queue: MathShape[],
) {
  for (const item of elements) {
    if (item.type === "math") {
      const idKey = item.id ? String(item.id) : "";
      const matched = byId.get(idKey) ?? queue[0];
      if (matched) {
        item.rawOoxml = matched.xml;
        if (!item.text && matched.fallback) item.text = matched.fallback;
        byId.delete(matched.id);
        queue.splice(queue.indexOf(matched), 1);
      }
    } else if (item.type === "group" || item.type === "diagram") {
      attachMathXmlToElements(item.elements, byId, queue);
    }
  }
}

/**
 * 为解析后的 `math` 元素挂载源 PPTX 中的原生 OMML `<p:sp>` 片段，
 * 使前端限制公式内容编辑的同时，导出时可按最新坐标无损还原为 PowerPoint 原生公式。
 */
export async function attachPreservedNativeOoxml(
  buffer: ArrayBuffer,
  slides: PptxSlideData[],
): Promise<void> {
  if (!slides.some((slide) => hasMathElement(slide.elements))) return;

  const zip = await JSZip.loadAsync(buffer);
  const slidePaths = await resolveSlidePaths(zip);

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    if (!hasMathElement(slide.elements)) continue;
    const path = slidePaths[i] ?? `ppt/slides/slide${i + 1}.xml`;
    const file = zip.file(path);
    if (!file) continue;

    const root = parseXmlDoc(await file.async("string"));
    if (!root) continue;
    const extracted = extractMathShapes(root);
    if (!extracted.length) continue;

    const byId = new Map<string, MathShape>();
    const queue: MathShape[] = [];
    for (const entry of extracted) {
      if (entry.id && !byId.has(entry.id)) byId.set(entry.id, entry);
      queue.push(entry);
    }
    attachMathXmlToElements(slide.elements, byId, queue);
  }
}
