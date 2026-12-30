import type { Element } from "@xmldom/xmldom";
import JSZip from "jszip";
import type { EditablePresentation, PptxExportResult, PptxExportWarning } from "../../types.js";
import { pptxBlob } from "../source.js";
import { append, nextRelId, P, R, readXml, serialize } from "./ooxml.js";

const presentationPath = "ppt/presentation.xml";
const typesPath = "[Content_Types].xml";

function relPath(path: string) {
  const slash = path.lastIndexOf("/") + 1;
  return path.slice(0, slash) + "_rels/" + path.slice(slash) + ".rels";
}

function resolveTarget(path: string, rel: Element) {
  const target = rel.getAttribute("Target")?.replaceAll("\\", "/");
  if (!target) throw new Error("部件关系缺少目标");
  const parts = target.startsWith("/") ? [] : path.split("/").slice(0, -1);
  for (const part of target.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!parts.pop()) throw new Error("无效的部件路径");
    } else parts.push(part);
  }
  return parts.join("/");
}

function relativeTarget(from: string, to: string) {
  const dir = from.split("/").slice(0, -1);
  const parts = to.split("/");
  while (dir.length && dir[0] === parts[0]) {
    dir.shift();
    parts.shift();
  }
  return "../".repeat(dir.length) + parts.join("/");
}

function relation(rels: Element, type: string) {
  return Array.from(rels.children).find((el) => el.getAttribute("Type") === R + "/" + type);
}

function mergeType(types: Element, source: Element, path: string, dest: string) {
  const entries = Array.from(source.children);
  const override = entries.find((el) => el.getAttribute("PartName") === "/" + path);
  const ext = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  const fallback = entries.find((el) => el.getAttribute("Extension")?.toLowerCase() === ext);
  const mime = (override ?? fallback)?.getAttribute("ContentType");
  if (!mime) throw new Error("重建部件缺少内容类型");
  const current = Array.from(types.children);
  const existing = current.find((el) => el.getAttribute("PartName") === "/" + dest);
  if (existing) {
    existing.setAttribute("ContentType", mime);
    return;
  }
  if (!override) {
    const standard = current.find((el) => el.getAttribute("Extension")?.toLowerCase() === ext);
    if (!standard) {
      append(types, "Default", { Extension: ext, ContentType: mime });
      return;
    }
    if (standard.getAttribute("ContentType") === mime) return;
  }
  append(types, "Override", { PartName: "/" + dest, ContentType: mime });
}

function createImporter(
  zip: JSZip,
  types: Element,
  source: JSZip,
  sourceTypes: Element,
  paths: Map<string, string>,
) {
  let serial = 0;
  function allocate(path: string) {
    const dot = path.lastIndexOf(".");
    let dest = path;
    while (zip.file(dest) || zip.file(relPath(dest))) {
      dest = path.slice(0, dot) + "_kit_" + ++serial + path.slice(dot);
    }
    return dest;
  }

  async function transfer(path: string, layout: string): Promise<string> {
    const dest = paths.get(path) ?? allocate(path);
    paths.set(path, dest);
    const file = source.file(path);
    if (!file) throw new Error("重建部件缺失");
    mergeType(types, sourceTypes, path, dest);
    if (!source.file(relPath(path))) {
      zip.file(dest, await file.async("uint8array"));
      return dest;
    }
    const root = await readXml(source, path);
    const rels = await readXml(source, relPath(path));
    const ids = new Map<string, string>();
    for (const rel of Array.from(rels.children)) {
      const oldId = rel.getAttribute("Id")!;
      const id = "rIdKit" + (ids.size + 1);
      ids.set(oldId, id);
      rel.setAttribute("Id", id);
      if (rel.getAttribute("TargetMode") === "External") continue;
      const target = resolveTarget(path, rel);
      let mapped = paths.get(target);
      if (rel.getAttribute("Type") === R + "/slideLayout") mapped = layout;
      // 备注会反向引用所属幻灯片，已登记的部件不能再次递归。
      mapped ??= await transfer(target, layout);
      rel.setAttribute("Target", relativeTarget(dest, mapped));
    }
    for (const node of [root, ...Array.from(root.getElementsByTagName("*"))]) {
      for (const attr of Array.from(node.attributes)) {
        if (attr.namespaceURI !== R) continue;
        const id = ids.get(attr.value);
        if (id) node.setAttributeNS(R, attr.name, id);
      }
    }
    zip.file(dest, serialize(root));
    zip.file(relPath(dest), serialize(rels));
    return dest;
  }
  return transfer;
}

interface SourcePage {
  path: string;
  entry: Element;
  rel: Element;
}

function readPages(zip: JSZip, list: Element, rels: Element) {
  const links = new Map(Array.from(rels.children, (rel) => [rel.getAttribute("Id"), rel]));
  const pages: SourcePage[] = [];
  for (const entry of Array.from(list.children)) {
    if (entry.localName !== "sldId") continue;
    const rel = links.get(entry.getAttributeNS(R, "id"));
    if (!rel || rel.getAttribute("Type") !== R + "/slide")
      throw new Error("原文件的幻灯片关系无效");
    const path = resolveTarget(presentationPath, rel);
    if (!zip.file(path) || !zip.file(relPath(path))) throw new Error("原文件的幻灯片缺失");
    pages.push({ path, entry, rel });
  }
  return pages;
}

async function layoutFor(zip: JSZip, path: string) {
  const link = relation(await readXml(zip, relPath(path)), "slideLayout");
  if (!link) throw new Error("幻灯片缺少版式");
  const layout = resolveTarget(path, link);
  if (!zip.file(layout)) throw new Error("原文件的版式缺失");
  return layout;
}

async function copyChanges(
  zip: JSZip,
  types: Element,
  root: Element,
  rels: Element,
  source: JSZip,
  changes: SourcePage[],
) {
  const paths = new Map<string, string>();
  changes.forEach((page, i) => paths.set(`ppt/slides/slide${i + 1}.xml`, page.path));
  const transfer = createImporter(zip, types, source, await readXml(source, typesPath), paths);
  const master = relation(rels, "notesMaster");
  const notesPath = "ppt/notesMasters/notesMaster1.xml";
  if (master) {
    const target = resolveTarget(presentationPath, master);
    if (!zip.file(target)) throw new Error("原文件的备注母版缺失");
    paths.set(notesPath, target);
  } else if (source.file(notesPath)) {
    const target = await transfer(notesPath, "");
    const Id = nextRelId(rels);
    append(rels, "Relationship", {
      Id,
      Type: R + "/notesMaster",
      Target: relativeTarget(presentationPath, target),
    });
    const notesList = append(root, "p:notesMasterIdLst");
    const masters = root.getElementsByTagNameNS(P, "sldMasterIdLst")[0];
    root.insertBefore(notesList, masters.nextSibling);
    append(notesList, "p:notesMasterId", { "r:id": Id });
  }
  const layouts = zip.file(/^ppt\/slideLayouts\/slideLayout\d+\.xml$/);
  let fallback = layouts[0]?.name;
  for (const file of layouts) {
    if ((await readXml(zip, file.name)).getAttribute("type") === "blank") {
      fallback = file.name;
      break;
    }
  }
  if (!fallback) throw new Error("原文件缺少可用版式");
  for (const [i, page] of changes.entries()) {
    const layout = zip.file(page.path) ? await layoutFor(zip, page.path) : fallback;
    await transfer(`ppt/slides/slide${i + 1}.xml`, layout);
  }
}

// 从旧页收集可能失效的部件，只删除回写后已不可达的内容，避免误删共享媒体。
async function reachable(zip: JSZip, roots: string[], fromSlides = false) {
  const seen = new Set(roots);
  for (const path of seen) {
    if (!zip.file(relPath(path))) continue;
    const rels = await readXml(zip, relPath(path));
    for (const rel of Array.from(rels.children)) {
      if (rel.getAttribute("TargetMode") === "External") continue;
      if (
        fromSlides &&
        ["slide", "slideLayout", "notesMaster"].some(
          (type) => rel.getAttribute("Type") === R + "/" + type,
        )
      )
        continue;
      const target = resolveTarget(path, rel);
      if (zip.file(target)) seen.add(target);
    }
  }
  return seen;
}

async function prune(zip: JSZip, types: Element, candidates: Set<string>) {
  if (!candidates.size) return;
  const live = await reachable(zip, ["", presentationPath]);
  for (const path of candidates) {
    if (live.has(path)) continue;
    zip.remove(path);
    zip.remove(relPath(path));
  }
  for (const entry of Array.from(types.children)) {
    const name = entry.getAttribute("PartName")?.slice(1);
    if (name && candidates.has(name) && !live.has(name)) types.removeChild(entry);
  }
}

export async function exportHybrid(
  doc: EditablePresentation,
  buffer: ArrayBuffer,
  preservedIds: ReadonlySet<string>,
  rebuild: (doc: EditablePresentation) => Promise<PptxExportResult>,
): Promise<PptxExportResult | undefined> {
  const zip = await JSZip.loadAsync(buffer);
  const root = await readXml(zip, presentationPath);
  const rels = await readXml(zip, relPath(presentationPath));
  const types = await readXml(zip, typesPath);
  if (
    root.namespaceURI !== P ||
    root.localName !== "presentation" ||
    types.localName !== "Types" ||
    rels.localName !== "Relationships"
  )
    throw new Error("原文件结构不完整");
  const list = root.getElementsByTagNameNS(P, "sldIdLst")[0];
  const pages = readPages(zip, list, rels);
  const used = new Set<SourcePage>();
  const preservedSlides: number[] = [];
  const dirty: number[] = [];
  const changes: SourcePage[] = [];
  let maxId = Math.max(255, ...pages.map((page) => Number(page.entry.getAttribute("id"))));
  let serial = pages.length;
  for (const page of pages) list.removeChild(page.entry);
  for (const [index, slide] of doc.slides.entries()) {
    const number = slide.sourceSlideNumber;
    let page = number && Number.isInteger(number) ? pages[number - 1] : undefined;
    if (page && used.has(page)) page = undefined;
    if (page) {
      used.add(page);
      list.appendChild(page.entry);
      if (preservedIds.has(slide.slideId)) {
        preservedSlides.push(index + 1);
        continue;
      }
    } else {
      let path: string;
      do path = `ppt/slides/slide${++serial}.xml`;
      while (zip.file(path));
      const Id = nextRelId(rels);
      const rel = append(rels, "Relationship", {
        Id,
        Type: R + "/slide",
        Target: relativeTarget(presentationPath, path),
      });
      const entry = append(list, "p:sldId", { id: ++maxId, "r:id": Id });
      page = { path, entry, rel };
    }
    dirty.push(index);
    changes.push(page);
  }
  if (!preservedSlides.length) return;
  const sameOrder =
    pages.length === doc.slides.length &&
    doc.slides.every((slide, i) => slide.sourceSlideNumber === i + 1);
  if (!dirty.length && sameOrder) {
    const output = buffer.slice(0);
    return {
      mode: "hybrid",
      preservedSlides,
      buffer: output,
      blob: pptxBlob(output),
      warnings: [],
    };
  }
  const removed = pages.filter((page) => !used.has(page));
  const candidates = await reachable(
    zip,
    [...removed, ...changes].map((page) => page.path).filter((path) => zip.file(path)),
    true,
  );
  for (const page of removed) rels.removeChild(page.rel);
  if (removed.length) {
    const deletedIds = new Set(removed.map((page) => page.rel.getAttribute("Id")));
    for (const ref of Array.from(root.getElementsByTagNameNS(P, "sld"))) {
      if (deletedIds.has(ref.getAttributeNS(R, "id"))) ref.parentNode?.removeChild(ref);
    }
  }
  const hadNotesMaster = !!relation(rels, "notesMaster");
  let warnings: PptxExportWarning[] = [];
  if (dirty.length) {
    const rebuilt = await rebuild({
      ...doc,
      slides: dirty.map((i, index) => {
        const slide = doc.slides[i];
        // 原版式仍由源文件提供，避免在修改页上再次绘制母版图形。
        return used.has(changes[index]) ? { ...slide, layoutElements: [] } : slide;
      }),
      slideTexts: dirty.map((i) => doc.slideTexts[i]),
    });
    warnings = rebuilt.warnings.map((w) => ({ ...w, slideNumber: dirty[w.slideNumber - 1] + 1 }));
    await copyChanges(zip, types, root, rels, await JSZip.loadAsync(rebuilt.buffer), changes);
  }
  if (!sameOrder || !hadNotesMaster) {
    zip.file(presentationPath, serialize(root));
    zip.file(relPath(presentationPath), serialize(rels));
  }
  await prune(zip, types, candidates);
  if (removed.length || changes.length) zip.file(typesPath, serialize(types));
  const output = await zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
  return { mode: "hybrid", preservedSlides, buffer: output, blob: pptxBlob(output), warnings };
}
