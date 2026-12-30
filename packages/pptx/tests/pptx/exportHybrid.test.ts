import JSZip from "jszip";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { createEditorRuntime } from "../../src/editor/runtime.js";
import type { PptxPresentation } from "../../src/types.js";
import { readXml } from "../../src/utils/export/ooxml.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { blankSlide, createTextBox } from "../../src/utils/insert.js";
import { normalizePresentation } from "../../src/utils/normalize.js";
import { parsePptx, releasePptxResources } from "../../src/utils/parse.js";

const size = { width: 864, height: 486 };
function page(text: string) {
  return {
    ...blankSlide(),
    note: "备注" + text,
    elements: [{ ...createTextBox(size), content: "<p>" + text + "</p>" }],
  };
}

async function sourceDeck() {
  const deck: PptxPresentation = {
    size,
    slides: ["甲", "乙", "丙", "丁"].map(page),
    themeColors: [],
    usedFonts: [],
    slideTexts: [],
  };
  const { buffer } = await exportPptx(normalizePresentation(deck));
  const zip = await JSZip.loadAsync(buffer);
  const path = "ppt/slides/slide3.xml";
  const xml = await zip.file(path)!.async("string");
  zip.file(
    path,
    xml.replace(
      "</p:sld>",
      '<p:timing><p:tnLst><p:par><p:cTn id="4321" dur="indefinite"/></p:par></p:tnLst></p:timing></p:sld>',
    ),
  );
  return { zip, buffer: await zip.generateAsync({ type: "arraybuffer" }) };
}

async function checkLinks(zip: JSZip) {
  for (const file of zip.file(/\.rels$/)) {
    const base = "https://package.invalid/" + file.name.replace("_rels/", "").slice(0, -5);
    const rels = await readXml(zip, file.name);
    const ids = new Set<string>();
    for (const rel of Array.from(rels.children)) {
      const id = rel.getAttribute("Id")!;
      assert.ok(!ids.has(id));
      ids.add(id);
      if (rel.getAttribute("TargetMode") === "External") continue;
      const path = new URL(rel.getAttribute("Target")!, base).pathname.slice(1);
      assert.ok(zip.file(path), file.name + " 缺少 " + path);
    }
  }
}

test("修改、删除、重排、复制与新增后保留原始动画及关系，重建内容按当前页码回读", async (t) => {
  const source = await sourceDeck();
  const initialPresentation = await parsePptx(source.buffer);
  const runtime = createEditorRuntime({ initialPresentation, sourceBuffer: source.buffer });
  t.after(() => runtime.dispose());
  const { dispatch, deleteSlide, reorderSlide, addSlide, duplicateSlide, exportPptx } =
    runtime.commands;
  const first = runtime.read().presentation.slides[0];
  dispatch({
    type: "UPDATE_ELEMENT_PROPS",
    slideId: first.slideId,
    uid: first.elements[0].uid,
    props: { content: '<p><a href="https://example.org/">改写</a></p>' },
  });
  deleteSlide(1);
  reorderSlide(1, 0);
  addSlide({ ...page("新增"), sourceSlideNumber: 2 }, 2);
  duplicateSlide(3);
  const slides = runtime.read().presentation.slides;
  assert.deepEqual(
    slides.map((slide) => slide.sourceSlideNumber),
    [3, 1, undefined, 4, undefined],
  );
  const result = await exportPptx();
  assert.equal(result.mode, "hybrid");
  assert.deepEqual(result.preservedSlides, [1, 4]);
  assert.deepEqual(result.warnings, []);
  const merged = await JSZip.loadAsync(result.buffer);
  for (const path of [
    "ppt/slides/slide3.xml",
    "ppt/slides/_rels/slide3.xml.rels",
    "ppt/notesSlides/notesSlide3.xml",
    "ppt/slideMasters/slideMaster1.xml",
    "ppt/theme/theme1.xml",
  ]) {
    assert.deepEqual(
      await merged.file(path)!.async("uint8array"),
      await source.zip.file(path)!.async("uint8array"),
    );
  }
  assert.match(await merged.file("ppt/slides/slide3.xml")!.async("string"), /p:timing/);
  assert.match(
    await merged.file("ppt/slides/_rels/slide1.xml.rels")!.async("string"),
    /https:\/\/example.org\//,
  );
  assert.equal(merged.file("ppt/slides/slide2.xml"), null);
  assert.equal(merged.file("ppt/slides/_rels/slide2.xml.rels"), null);
  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  assert.deepEqual(
    parsed.slideTexts.map((text) => text.trim()),
    ["丙", "改写", "新增", "丁", "丁"],
  );
  assert.match(parsed.slides[2].note, /备注新增/);
  await checkLinks(merged);
  const again = createEditorRuntime({ initialPresentation: parsed, sourceBuffer: result.buffer });
  t.after(() => again.dispose());
  again.commands.updateSlideNote(again.read().presentation.slides[1].slideId, "再次编辑");
  const next = await again.commands.exportPptx();
  assert.deepEqual(next.preservedSlides, [1, 3, 4, 5]);
  const roundtrip = await parsePptx(next.buffer);
  t.after(() => releasePptxResources(roundtrip));
  assert.deepEqual(roundtrip.slideTexts, parsed.slideTexts);
});

test("撤销与重新加载重置保留页，替换和重做只重建修改页", async (t) => {
  const source = await sourceDeck();
  const initialPresentation = await parsePptx(source.buffer);
  const runtime = createEditorRuntime({ initialPresentation, sourceBuffer: source.buffer });
  t.after(() => runtime.dispose());
  const cmd = runtime.commands;
  const first = runtime.read().presentation.slides[0];
  cmd.updateSlideNote(first.slideId, "新备注");
  assert.deepEqual((await cmd.exportPptx()).preservedSlides, [2, 3, 4]);
  cmd.undo();
  const undone = await cmd.exportPptx();
  assert.deepEqual(undone.preservedSlides, [1, 2, 3, 4]);
  assert.deepEqual(undone.buffer, source.buffer);
  cmd.redo();
  assert.deepEqual((await cmd.exportPptx()).preservedSlides, [2, 3, 4]);
  cmd.loadPresentation(initialPresentation);
  assert.deepEqual((await cmd.exportPptx()).preservedSlides, [1, 2, 3, 4]);
  cmd.replaceSlide(first.slideId, { ...page("替换"), sourceSlideNumber: 1 });
  assert.equal(runtime.read().presentation.slides[0].sourceSlideNumber, undefined);
  assert.deepEqual((await cmd.exportPptx()).preservedSlides, [2, 3, 4]);
});

test("真实文稿仅重建新增页，降级提示对应导出页码，损坏的源文件可回退", async (t) => {
  const sourceBuffer = new Uint8Array(
    await readFile(new URL("../fixtures/shapes-and-fills.pptx", import.meta.url)),
  ).buffer;
  const original = await parsePptx(sourceBuffer);
  t.after(() => releasePptxResources(original));
  const doc = normalizePresentation(original);
  const preservedSlideIds = new Set(doc.slides.map((slide) => slide.slideId));
  const extra = normalizePresentation({ ...original, slides: [page("新增")] }).slides[0];
  extra.slideId = "new";
  extra.sourceSlideNumber = undefined;
  extra.elements.push({
    type: "audio",
    id: "missing",
    uid: "missing",
    blob: "",
    ref: "",
    left: 0,
    top: 0,
    width: 20,
    height: 20,
    order: 1,
  });
  doc.slides.push(extra);
  const result = await exportPptx(doc, undefined, { sourceBuffer, preservedSlideIds });
  assert.equal(result.mode, "hybrid");
  assert.deepEqual(
    result.preservedSlides,
    original.slides.map((_, i) => i + 1),
  );
  assert.deepEqual(
    result.warnings.map((w) => [w.slideNumber, w.code]),
    [[doc.slides.length, "media-skipped"]],
  );
  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  assert.deepEqual(parsed.slideTexts.slice(0, -1), original.slideTexts);
  assert.match(parsed.slideTexts.at(-1)!, /新增/);
  const fallback = await exportPptx(doc, undefined, {
    sourceBuffer: new ArrayBuffer(3),
    preservedSlideIds,
  });
  assert.equal(fallback.mode, "rebuild");
  assert.equal(fallback.warnings[0].code, "hybrid-fallback");
  assert.equal(fallback.warnings[0].severity, "info");
});

test("同名媒体与预览图分配独立路径，保留页与重建页均可取回各自的二进制", async (t) => {
  const audio = (data: string) => ({
    type: "audio" as const,
    id: "audio",
    order: 0,
    ref: "",
    left: 20,
    top: 40,
    width: 36,
    height: 36,
    blob: "data:audio/mpeg;base64," + btoa(data),
  });
  const input = normalizePresentation({
    size,
    themeColors: [],
    usedFonts: [],
    slideTexts: [],
    slides: [{ ...blankSlide(), elements: [audio("ID3old")] }, page("待修改")],
  });
  const source = await exportPptx(input);
  input.slides[1].elements = [{ ...audio("ID3new"), uid: "new" }];
  const result = await exportPptx(input, undefined, {
    sourceBuffer: source.buffer,
    preservedSlideIds: new Set([input.slides[0].slideId]),
  });
  assert.deepEqual(result.preservedSlides, [1]);
  assert.deepEqual(result.warnings, []);
  const zip = await JSZip.loadAsync(result.buffer);
  await checkLinks(zip);
  const parsed = await parsePptx(result.buffer);
  t.after(() => releasePptxResources(parsed));
  for (const [i, slide] of parsed.slides.entries()) {
    const item = slide.elements[0];
    assert.equal(item.type, "audio");
    assert.equal(await (await fetch(item.blob)).text(), i === 0 ? "ID3old" : "ID3new");
  }
});
