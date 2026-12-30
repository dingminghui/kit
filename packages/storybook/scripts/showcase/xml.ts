import type { Element } from "@xmldom/xmldom";
import { DOMParser, XMLSerializer } from "@xmldom/xmldom";
import type JSZip from "jszip";

export const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
export const diagram = "http://schemas.openxmlformats.org/drawingml/2006/diagram";
export const chartEx = "http://schemas.microsoft.com/office/drawing/2014/chartex";
const namespaces = `xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
 xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
 xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"
 xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main"
 xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main"
 xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"
 xmlns:dgm="${diagram}" xmlns:cx="${chartEx}" xmlns:r="${rel}"`;
export const serialize = (node: Element) => new XMLSerializer().serializeToString(node);
function parse(xml: string) {
  const doc = new DOMParser({
    onError: (_level, msg) => {
      throw new Error(msg);
    },
  }).parseFromString(xml, "application/xml");
  if (!doc.documentElement) throw new Error("XML 缺少根节点");
  return doc.documentElement;
}
export function fragment(parent: Element, xml: string) {
  const root = parse(`<root ${namespaces}>${xml}</root>`);
  return parent.ownerDocument!.importNode(root.children[0], true) as Element;
}
export function add(parent: Element, xml: string) {
  const node = fragment(parent, xml);
  parent.appendChild(node);
  return node;
}
export function get(root: Element, tag: string) {
  const el = root.getElementsByTagName(tag)[0];
  if (!el) throw new Error("缺少节点 " + tag);
  return el;
}
export function named(root: Element, name: string) {
  const nv = Array.from(root.getElementsByTagName("p:cNvPr")).find(
    (n) => n.getAttribute("name") === name,
  );
  if (!nv) throw new Error("缺少对象 " + name);
  return nv.parentNode!.parentNode as Element;
}
export function replace(old: Element, xml: string) {
  const node = fragment(old, xml);
  old.parentNode!.replaceChild(node, old);
  return node;
}
export async function edit(zip: JSZip, path: string, fn: (root: Element) => void) {
  const root = parse(await zip.file(path)!.async("string"));
  fn(root);
  zip.file(path, serialize(root));
}
export const emu = (inch: number) => Math.round(inch * 914400);
export function transform(x: number, y: number, w: number, h: number) {
  return `<a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/>`;
}
export function rectangle(id: number, x: number, y: number, w: number, h: number, color: string) {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="色条 ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm>${transform(x, y, w, h)}</a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></p:spPr></p:sp>`;
}
