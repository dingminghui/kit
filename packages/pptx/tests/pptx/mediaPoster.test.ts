import JSZip from "jszip";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PptxMediaElement } from "../../src/components/slide/PptxMediaElement.js";
import type { PptxElement, PptxPresentation } from "../../src/types.js";
import { parseImageDimensions } from "../../src/utils/export/imageSize.js";
import { readXml } from "../../src/utils/export/ooxml.js";
import { exportPptx } from "../../src/utils/exportPptx.js";
import { blankSlide } from "../../src/utils/insert.js";
import { AssetRegistry, normalizePresentation } from "../../src/utils/normalize.js";
import { attachPreservedNativeOoxml } from "../../src/utils/ooxmlPreserve.js";
import { parsePptx, releasePptxResources } from "../../src/utils/parse.js";

test("第 11 页音频封面连续导出两次仍与原图逐字节一致，释放资源后地址失效", async () => {
  const file = new URL(
    "../../../storybook/public/samples/pptx/kit-pptx-feature-showcase.pptx",
    import.meta.url,
  );
  let buffer = new Uint8Array(await readFile(file)).buffer;
  const zip = await JSZip.loadAsync(buffer);
  const original = await zip.file("ppt/media/image-11-1.png")!.async("uint8array");
  assert.deepEqual(parseImageDimensions(original), { width: 1600, height: 400 });

  for (let pass = 0; pass <= 2; pass++) {
    const doc = await parsePptx(buffer);
    const assets = new AssetRegistry(doc);
    const audio = doc.slides[10].elements.find((item) => item.type === "audio");
    try {
      assert.ok(audio?.posterBlob);
      assert.match(audio.posterBlob, /^blob:/);
      const poster = await (await fetch(audio.posterBlob)).blob();
      assert.equal(poster.type, "image/png");
      const bytes = new Uint8Array(await poster.arrayBuffer());
      assert.deepEqual(parseImageDimensions(bytes), { width: 1600, height: 400 });
      assert.deepEqual(bytes, original);
      if (pass < 2) buffer = (await exportPptx(normalizePresentation(doc), assets)).buffer;
    } finally {
      assets.dispose();
    }
    await assert.rejects(fetch(audio.posterBlob));
  }
});

const base = { left: 0, top: 0, width: 400, height: 100, ref: "", order: 0 };
const audio = { ...base, type: "audio", id: "a", blob: "data:audio/mpeg;base64,SUQz" } as const;
const video = { ...base, type: "video", id: "v", blob: "data:video/mp4;base64,QUJD" } as const;

test("缺失或失效的封面在横向、方形和纵向媒体框中等比居中，往返后保留", async (t) => {
  const elements: PptxElement[] = [
    audio,
    { ...video, width: 320, height: 180, posterBlob: "blob:expired" },
    { ...audio, id: "b", width: 100 },
    { ...video, id: "w", width: 100, height: 400 },
  ];
  let doc: PptxPresentation = {
    size: { width: 960, height: 540 },
    slides: [{ ...blankSlide(), elements }],
    slideTexts: [""],
    themeColors: [],
    usedFonts: [],
  };
  for (let pass = 0; pass < 2; pass++) {
    const result = await exportPptx(normalizePresentation(doc));
    assert.deepEqual(result.warnings, []);
    const zip = await JSZip.loadAsync(result.buffer);
    const root = await readXml(zip, "ppt/slides/slide1.xml");
    const pics = Array.from(root.getElementsByTagName("p:pic"));
    assert.equal(pics.length, elements.length);
    const parsed = await parsePptx(result.buffer);
    t.after(() => releasePptxResources(parsed));
    for (const [index, pic] of pics.entries()) {
      const item = parsed.slides[0].elements[index];
      const { type, width, height } = elements[index];
      assert.equal(item.type, type);
      assert.ok(item.posterBlob);
      const bytes = new Uint8Array(await (await fetch(item.posterBlob)).arrayBuffer());
      assert.deepEqual(parseImageDimensions(bytes), { width: 512, height: 512 });
      const ext = pic.getElementsByTagName("a:ext")[0];
      assert.equal(Number(ext.getAttribute("cx")), width * 12700);
      assert.equal(Number(ext.getAttribute("cy")), height * 12700);
      const rect = pic.getElementsByTagName("a:srcRect")[0];
      const side = Math.min(width, height);
      for (const edge of ["l", "r", "t", "b"]) {
        const size = edge === "l" || edge === "r" ? width : height;
        assert.equal(rect.getAttribute(edge), String(Math.round(50000 * (1 - size / side))));
      }
    }
    doc = parsed;
  }
});

test("嵌套媒体优先按 ID 匹配，顺序兜底保留仅含 p14:media 的封面", async (t) => {
  const zip = new JSZip();
  function pic(id: string, media: string) {
    return `<p:pic><p:nvPicPr><p:cNvPr id="${id}"/><p:nvPr>${media}</p:nvPr></p:nvPicPr>
      <p:blipFill><a:blip r:embed="img${id}"/></p:blipFill></p:pic>`;
  }
  zip.file(
    "ppt/slides/slide1.xml",
    `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"
    xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
    xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main"
    xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
    <p:grpSp>${pic("1", "")}${pic("v", "<a:videoFile/>")}${pic("2", "<p14:media/>")}</p:grpSp></p:sld>`,
  );
  zip.file(
    "ppt/slides/_rels/slide1.xml.rels",
    `<Relationships>
    <Relationship Id="imgv" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/video.JPG"/>
    <Relationship Id="img2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="/ppt/media/audio.png"/>
    </Relationships>`,
  );
  zip.file("ppt/media/video.JPG", "video");
  zip.file("ppt/media/audio.png", "audio");
  const first: PptxElement = { ...audio };
  const second: PptxElement = { ...video };
  const group: PptxElement = {
    ...base,
    type: "group",
    id: "g",
    rotate: 0,
    isFlipH: false,
    isFlipV: false,
    elements: [first, second],
  };
  const slides = [{ ...blankSlide(), elements: [group] }];
  await attachPreservedNativeOoxml(await zip.generateAsync({ type: "arraybuffer" }), slides);
  const assets = new AssetRegistry();
  assets.collect(slides);
  t.after(() => assets.dispose());
  assert.ok(first.posterBlob && second.posterBlob);
  assert.equal(await (await fetch(first.posterBlob)).text(), "audio");
  const poster = await (await fetch(second.posterBlob)).blob();
  assert.equal(poster.type, "image/jpeg");
  assert.equal(await poster.text(), "video");
  const preview = renderToStaticMarkup(
    createElement(PptxMediaElement, { element: { ...second, blob: "blob:video" } }),
  );
  assert.ok(preview.includes(`poster="${second.posterBlob}"`));
});
