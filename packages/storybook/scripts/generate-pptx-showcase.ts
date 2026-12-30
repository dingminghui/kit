import JSZip from "jszip";
import { writeFile } from "node:fs/promises";
import pptxgen from "pptxgenjs";
import { advancedSlides } from "./showcase/advanced.js";
import { boundaries } from "./showcase/boundaries.js";
import { dataSlides, report } from "./showcase/data.js";
import { graphics } from "./showcase/graphics.js";
import { cover, groups, math, media, paths, pictures, swatches } from "./showcase/patches.js";
import { edit } from "./showcase/xml.js";

const deck = new pptxgen();
deck.layout = "LAYOUT_WIDE";
deck.author = "@kit/pptx";
deck.title = "@kit/pptx 全功能与边界特性演示";
graphics(deck);
dataSlides(deck);
advancedSlides(deck);
report(deck.addSlide());
const zip = await JSZip.loadAsync((await deck.write({ outputType: "nodebuffer" })) as Buffer);
const patches: Record<number, typeof cover> = {
  1: cover,
  3: swatches,
  4: paths,
  5: pictures,
  9: groups,
  10: math,
  11: media,
};
for (let i = 1; i <= 12; i++) {
  await edit(zip, `ppt/slides/slide${i}.xml`, (root) => {
    Array.from(root.getElementsByTagName("p:cNvPr")).forEach((nv, index) =>
      nv.setAttribute("id", String(index + 1)),
    );
    patches[i]?.(root);
  });
}
await boundaries(zip);

// 固定外层包与图表工作簿的时间戳，避免重复生成无意义的二进制差异。
async function pack(archive: JSZip) {
  const fixed = new Date("2025-01-01T00:00:00Z");
  const stable = new JSZip();
  for (const path of Object.keys(archive.files).sort()) {
    const file = archive.files[path];
    if (file.dir) continue;
    let data = await file.async("nodebuffer");
    if (path.endsWith(".xlsx")) data = await pack(await JSZip.loadAsync(data));
    if (path === "docProps/core.xml")
      data = Buffer.from(data.toString().replace(/\d{4}-\d\d-\d\dT[^<]+Z/g, fixed.toISOString()));
    stable.file(path, data, { date: fixed, createFolders: false });
  }
  return stable.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
await writeFile(
  new URL("../public/samples/pptx/kit-pptx-feature-showcase.pptx", import.meta.url),
  await pack(zip),
);
