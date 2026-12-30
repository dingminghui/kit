import JSZip from "jszip";
import type { GradientFill } from "pptxtojson";
import { normalizeColor } from "../htmlToRuns.js";

export type GradientPatch = {
  slideNumber: number;
  gradXml: string;
} & ({ target: "background" } | { target: "shape"; markerName: string; restoreName: string });

type ShapePatch = Extract<GradientPatch, { target: "shape" }>;

function escapeXmlAttr(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function buildGradientXml(fill: GradientFill): string | null {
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

  const gsXml = rawStops
    .map(({ pos, color }) => {
      const alphaVal = Math.round((100 - color.transparency) * 1000);
      const alphaTag = alphaVal < 100000 ? `<a:alpha val="${alphaVal}"/>` : "";
      return `<a:gs pos="${pos}"><a:srgbClr val="${color.color}">${alphaTag}</a:srgbClr></a:gs>`;
    })
    .join("");

  if (fill.value.path && fill.value.path !== "line") {
    const pathType = fill.value.path === "rect" ? "rect" : "circle";
    return `<a:gradFill flip="none" rotWithShape="1"><a:gsLst>${gsXml}</a:gsLst><a:path path="${pathType}"><a:fillToRect l="50000" t="50000" r="50000" b="50000"/></a:path></a:gradFill>`;
  }

  const rot = Number.isFinite(fill.value.rot) ? fill.value.rot : 0;
  const ang = Math.round((((rot % 360) + 360) % 360) * 60000);
  return `<a:gradFill flip="none" rotWithShape="1"><a:gsLst>${gsXml}</a:gsLst><a:lin ang="${ang}" scaled="0"/></a:gradFill>`;
}

function insertAfterFirstTag(head: string, tags: string[], xml: string): string {
  for (const tag of tags) {
    const index = head.indexOf(tag);
    if (index < 0) continue;
    const pos = index + tag.length;
    return head.slice(0, pos) + xml + head.slice(pos);
  }
  return head;
}

function replaceFillInBlock(block: string, gradXml: string): string {
  // 边框也可能包含 solidFill，只替换边框之前的形状填充。
  const line = block.search(/<a:ln\b/);
  const head = line < 0 ? block : block.slice(0, line);
  const tail = block.slice(head.length);
  const fill = /<a:solidFill\b[\s\S]*?<\/a:solidFill>|<a:noFill\s*\/>/;
  if (fill.test(head)) return head.replace(fill, gradXml) + tail;
  return insertAfterFirstTag(head, ["</a:prstGeom>", "</a:custGeom>"], gradXml) + tail;
}

function patchShapeGradient(shape: string, patches: Map<string, ShapePatch>): string {
  const name = /(<p:cNvPr\b[^>]*?\sname=")([^"]*)"/.exec(shape);
  if (!name) return shape;
  const [attribute, prefix, marker] = name;
  const patch = patches.get(marker);
  if (!patch) return shape;

  const restored = shape.replace(attribute, () => `${prefix}${escapeXmlAttr(patch.restoreName)}"`);
  return restored.replace(/<p:spPr\b[^>]*>[\s\S]*?<\/p:spPr>/, (block) =>
    replaceFillInBlock(block, patch.gradXml),
  );
}

function patchBackgroundGradient(xml: string, gradXml: string): string {
  const bgStart = xml.indexOf("<p:bg>");
  const bgEnd = xml.indexOf("</p:bg>");
  if (bgStart >= 0 && bgEnd > bgStart) {
    const bgBlock = xml.slice(bgStart, bgEnd + "</p:bg>".length);
    const updated = replaceFillInBlock(bgBlock, gradXml);
    return xml.slice(0, bgStart) + updated + xml.slice(bgEnd + "</p:bg>".length);
  }
  const spTreeStart = xml.indexOf("<p:spTree>");
  if (spTreeStart < 0) return xml;
  const bgXml = `<p:bg><p:bgPr>${gradXml}<a:effectLst/></p:bgPr></p:bg>`;
  return xml.slice(0, spTreeStart) + bgXml + xml.slice(spTreeStart);
}

function patchSlide(xml: string, patches: GradientPatch[]) {
  const shapes = new Map<string, ShapePatch>();
  for (const patch of patches) {
    if (patch.target === "background") {
      xml = patchBackgroundGradient(xml, patch.gradXml);
    } else {
      shapes.set(escapeXmlAttr(patch.markerName), patch);
    }
  }
  if (shapes.size) {
    xml = xml.replace(/<p:sp\b[^>]*>[\s\S]*?<\/p:sp>/g, (shape) =>
      patchShapeGradient(shape, shapes),
    );
  }
  // 空线条会让 PowerPoint 套用默认边框色。
  return xml.replaceAll("<a:ln></a:ln>", "<a:ln><a:noFill/></a:ln>");
}

export async function applyOoxmlPatches(
  buffer: ArrayBuffer,
  patches: GradientPatch[],
  slideCount = 0,
): Promise<ArrayBuffer> {
  const zip = await JSZip.loadAsync(buffer);
  const bySlide = new Map<number, GradientPatch[]>();
  for (const patch of patches) {
    const list = bySlide.get(patch.slideNumber) ?? [];
    list.push(patch);
    bySlide.set(patch.slideNumber, list);
  }

  let modified = false;
  const totalSlides = Math.max(slideCount, ...bySlide.keys(), 0);
  for (let slideNumber = 1; slideNumber <= totalSlides; slideNumber++) {
    const path = `ppt/slides/slide${slideNumber}.xml`;
    const file = zip.file(path);
    if (!file) continue;
    const original = await file.async("string");
    const xml = patchSlide(original, bySlide.get(slideNumber) ?? []);
    if (xml !== original) {
      zip.file(path, xml);
      modified = true;
    }
  }

  if (!modified) return buffer;
  return zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
}
