import type { Element } from "@xmldom/xmldom";
import JSZip from "jszip";
import type {
  EditableSlide,
  PptxExportWarning,
  PptxSourceFeature,
  PptxSourceReport,
} from "../types.js";
import { P, R, readXml } from "./export/ooxml.js";

const PRESENTATION_PATH = "ppt/presentation.xml";
const ANIMATION_TAGS = new Set([
  "anim",
  "animEffect",
  "animMotion",
  "animRot",
  "animScale",
  "animClr",
  "set",
]);

function relPath(path: string) {
  const slash = path.lastIndexOf("/") + 1;
  return path.slice(0, slash) + "_rels/" + path.slice(slash) + ".rels";
}

function resolveTarget(from: string, target: string) {
  const normalized = target.replaceAll("\\", "/");
  const parts = normalized.startsWith("/") ? [] : from.split("/").slice(0, -1);
  for (const part of normalized.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

function hasElementByLocalName(root: Element, name: string) {
  return Array.from(root.getElementsByTagName("*")).some((node) => node.localName === name);
}

function findTransition(root: Element) {
  return Array.from(root.getElementsByTagName("*")).find((node) => node.localName === "transition");
}

function hasAnimationNode(root: Element) {
  const timings = Array.from(root.getElementsByTagName("*")).filter(
    (node) => node.localName === "timing",
  );
  for (const timing of timings) {
    const nodes = Array.from(timing.getElementsByTagName("*"));
    if (nodes.some((node) => node.localName !== null && ANIMATION_TAGS.has(node.localName)))
      return true;
  }
  return false;
}

function hasNonPlaceholderGraphic(layoutRoot: Element) {
  const tree = Array.from(layoutRoot.getElementsByTagName("*")).find(
    (node) => node.localName === "spTree",
  );
  if (!tree) return false;
  for (const child of Array.from(tree.children)) {
    const tag = child.localName;
    if (tag !== "sp" && tag !== "pic" && tag !== "grpSp" && tag !== "graphicFrame") continue;
    if (!hasElementByLocalName(child, "ph")) return true;
  }
  return false;
}

async function readSlidePaths(zip: JSZip) {
  const root = await readXml(zip, PRESENTATION_PATH);
  const rels = await readXml(zip, relPath(PRESENTATION_PATH));
  const list = root.getElementsByTagNameNS(P, "sldIdLst")[0];
  if (!list) return [];

  const links = new Map(Array.from(rels.children, (rel) => [rel.getAttribute("Id"), rel]));
  const paths: string[] = [];
  for (const entry of Array.from(list.children)) {
    if (entry.localName !== "sldId") continue;
    const rel = links.get(entry.getAttributeNS(R, "id"));
    if (!rel || rel.getAttribute("Type") !== R + "/slide") continue;
    const target = rel.getAttribute("Target");
    if (!target) continue;
    paths.push(resolveTarget(PRESENTATION_PATH, target));
  }
  return paths;
}

async function inspectSlide(
  zip: JSZip,
  slidePath: string,
  layoutCache: Map<string, boolean>,
): Promise<PptxSourceFeature[]> {
  if (!zip.file(slidePath)) return [];
  const features: PptxSourceFeature[] = [];
  const slideXml = await readXml(zip, slidePath);
  const relsFile = relPath(slidePath);
  const rels = zip.file(relsFile) ? Array.from((await readXml(zip, relsFile)).children) : [];

  const transition = findTransition(slideXml);
  if (transition) {
    features.push({
      code: "transition-dropped",
      severity: "skipped",
      message: "包含切页动画，全量导出时将丢弃",
    });
  }

  const hasTiming = hasElementByLocalName(slideXml, "timing");
  if (hasTiming && hasAnimationNode(slideXml)) {
    features.push({
      code: "animation-dropped",
      severity: "skipped",
      message: "包含元素动画，全量导出时将丢弃",
    });
  }

  const hasAdvTm = Boolean(transition?.getAttribute("advTm"));
  const hasAudioRel = rels.some((rel) => {
    const type = rel.getAttribute("Type") ?? "";
    return type.endsWith("/audio") || type.endsWith("/media");
  });
  if (hasAdvTm || (hasAudioRel && hasTiming)) {
    features.push({
      code: "narration-dropped",
      severity: "skipped",
      message: "包含配音自动播放或自动换片计时，全量导出时将丢弃",
    });
  }

  const hasChartEx = rels.some((rel) => /chartex/i.test(rel.getAttribute("Type") ?? ""));
  if (hasChartEx) {
    features.push({
      code: "chartex-dropped",
      severity: "skipped",
      message: "包含扩展图表（ChartEx），全量导出时将丢弃",
    });
  }

  const hasSmartArt = rels.some((rel) => /diagramdata/i.test(rel.getAttribute("Type") ?? ""));
  if (hasSmartArt) {
    features.push({
      code: "smartart-flattened",
      severity: "lossy",
      message: "包含 SmartArt 图示，全量导出时将扁平化为独立图形",
    });
  }

  const layoutRel = rels.find((rel) => rel.getAttribute("Type") === R + "/slideLayout");
  const layoutTarget = layoutRel?.getAttribute("Target");
  if (layoutTarget) {
    const layoutPath = resolveTarget(slidePath, layoutTarget);
    let hasLayoutGraphics = layoutCache.get(layoutPath);
    if (hasLayoutGraphics === undefined) {
      hasLayoutGraphics = false;
      if (zip.file(layoutPath)) {
        try {
          hasLayoutGraphics = hasNonPlaceholderGraphic(await readXml(zip, layoutPath));
        } catch {
          hasLayoutGraphics = false;
        }
      }
      layoutCache.set(layoutPath, hasLayoutGraphics);
    }
    if (hasLayoutGraphics) {
      features.push({
        code: "layout-flattened",
        severity: "info",
        message: "包含版式母版图形，全量导出时将扁平化写入页面底层",
      });
    }
  }

  return features;
}

/** 扫描原始 .pptx 中全量重建无法保留的特性，用于导出前后向用户明确提示。 */
export async function inspectPptxFeatures(buffer: ArrayBuffer): Promise<PptxSourceReport> {
  const slides: Record<number, PptxSourceFeature[]> = {};
  try {
    const zip = await JSZip.loadAsync(buffer);
    const paths = await readSlidePaths(zip);
    const layoutCache = new Map<string, boolean>();
    for (const [index, slidePath] of paths.entries()) {
      const features = await inspectSlide(zip, slidePath, layoutCache);
      if (features.length) slides[index + 1] = features;
    }
  } catch {
    return { slides: {} };
  }
  return { slides };
}

/** 按当前幻灯片顺序映射源文件特性提示；已删除页自动过滤，新增页不产生源提示。 */
export function collectSourceWarnings(
  slides: Pick<EditableSlide, "sourceSlideNumber">[],
  sourceReport?: PptxSourceReport,
): PptxExportWarning[] {
  if (!sourceReport) return [];
  const warnings: PptxExportWarning[] = [];
  for (const [index, slide] of slides.entries()) {
    const sourceNumber = slide.sourceSlideNumber;
    if (!sourceNumber) continue;
    const features = sourceReport.slides[sourceNumber];
    if (!features?.length) continue;
    const slideNumber = index + 1;
    for (const feature of features) {
      warnings.push({
        slideNumber,
        code: feature.code,
        severity: feature.severity,
        message: feature.message,
      });
    }
  }
  return warnings;
}
