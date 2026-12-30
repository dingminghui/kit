import type { Element } from "@xmldom/xmldom";
import type JSZip from "jszip";
import { sineWave } from "./assets.js";
import { add, chartEx, diagram, edit, get, named, rectangle, rel, transform } from "./xml.js";

const drawing = "http://schemas.microsoft.com/office/drawing/2008/diagram";
const drawingRel = "http://schemas.microsoft.com/office/2007/relationships/diagramDrawing";
const drawingShapes = [
  rectangle(2, 0, 0.15, 1.55, 0.32, "077E78"),
  rectangle(3, 1.69, 0.15, 1.55, 0.32, "38BFAB"),
]
  .join("")
  .replaceAll("p:", "dsp:");
const parts = [
  {
    name: "diagrams/drawing1",
    id: "Drawing",
    type: drawingRel,
    mime: "vnd.ms-office.drawingml.diagramDrawing+xml",
    xml: `<dsp:drawing xmlns:dsp="${drawing}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><dsp:spTree><dsp:nvGrpSpPr><dsp:cNvPr id="1" name="回退图形"/><dsp:cNvGrpSpPr/></dsp:nvGrpSpPr><dsp:grpSpPr/>${drawingShapes}</dsp:spTree></dsp:drawing>`,
  },
  {
    name: "diagrams/layout1",
    id: "Layout",
    type: rel + "/diagramLayout",
    mime: "vnd.openxmlformats-officedocument.drawingml.diagramLayout+xml",
    xml: `<dgm:layoutDef xmlns:dgm="${diagram}" uniqueId="urn:kit:linear"><dgm:title val="水平排列"/><dgm:desc val="两段观测流程"/><dgm:layoutNode name="row"><dgm:alg type="lin"/><dgm:forEach name="items" axis="ch" ptType="node"><dgm:layoutNode name="item"><dgm:alg type="sp"/><dgm:shape type="rect"/><dgm:presOf/></dgm:layoutNode></dgm:forEach></dgm:layoutNode></dgm:layoutDef>`,
  },
  {
    name: "diagrams/quickStyle1",
    id: "Style",
    type: rel + "/diagramQuickStyle",
    mime: "vnd.openxmlformats-officedocument.drawingml.diagramStyle+xml",
    xml: `<dgm:styleDef xmlns:dgm="${diagram}" uniqueId="urn:kit:flat"><dgm:title val="平面"/><dgm:desc val="无阴影"/></dgm:styleDef>`,
  },
  {
    name: "diagrams/colors1",
    id: "Colors",
    type: rel + "/diagramColors",
    mime: "vnd.openxmlformats-officedocument.drawingml.diagramColors+xml",
    xml: `<dgm:colorsDef xmlns:dgm="${diagram}" uniqueId="urn:kit:sea"><dgm:title val="海蓝"/><dgm:desc val="海区配色"/></dgm:colorsDef>`,
  },
  {
    name: "diagrams/data1",
    id: "Data",
    type: rel + "/diagramData",
    mime: "vnd.openxmlformats-officedocument.drawingml.diagramData+xml",
    xml: `<dgm:dataModel xmlns:dgm="${diagram}"><dgm:ptLst><dgm:pt modelId="0" type="doc"/><dgm:pt modelId="1"/><dgm:pt modelId="2"/></dgm:ptLst><dgm:cxnLst><dgm:cxn modelId="3" srcId="0" destId="1" srcOrd="0" destOrd="0"/><dgm:cxn modelId="4" srcId="0" destId="2" srcOrd="1" destOrd="0"/></dgm:cxnLst><dgm:extLst><a:ext xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" uri="{C2F41010-65B3-11D1-A29F-00AA00C14882}"><dsp:dataModelExt xmlns:dsp="${drawing}" relId="rIdDrawing"/></a:ext></dgm:extLst></dgm:dataModel>`,
  },
  {
    name: "charts/chartEx1",
    id: "ChartEx",
    type: "http://schemas.microsoft.com/office/2014/relationships/chartEx",
    mime: "vnd.ms-office.chartex+xml",
    xml: `<cx:chartSpace xmlns:cx="${chartEx}"><cx:chartData><cx:data id="0"><cx:numDim type="val"><cx:lvl ptCount="3"><cx:pt idx="0">40</cx:pt><cx:pt idx="1">12</cx:pt><cx:pt idx="2">-6</cx:pt></cx:lvl></cx:numDim></cx:data></cx:chartData><cx:chart><cx:plotArea><cx:plotAreaRegion><cx:series layoutId="waterfall"><cx:dataId val="0"/></cx:series></cx:plotAreaRegion></cx:plotArea></cx:chart></cx:chartSpace>`,
  },
];

function effects(root: Element) {
  const title = get(named(root, "Title"), "p:cNvPr").getAttribute("id");
  add(root, '<p:transition advTm="5000"><p:fade/></p:transition>');
  add(
    root,
    `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>
 <p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="2" dur="600" fill="hold"/><p:tgtEl><p:spTgt spid="${title}"/></p:tgtEl></p:cBhvr></p:animEffect>
 </p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>`,
  );
  const tree = get(root, "p:spTree");
  function frame(id: number, x: number, uri: string, data: string) {
    return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="示例 ${id}"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
 <p:xfrm>${transform(x, 6.16, 3.38, 0.64)}</p:xfrm><a:graphic><a:graphicData uri="${uri}">${data}</a:graphicData></a:graphic></p:graphicFrame>`;
  }
  add(
    tree,
    frame(
      101,
      2.36,
      diagram,
      '<dgm:relIds r:dm="rIdData" r:lo="rIdLayout" r:qs="rIdStyle" r:cs="rIdColors"/>',
    ),
  );
  const waterfall = frame(103, 8.98, chartEx, '<cx:chart r:id="rIdChartEx"/>');
  const fallback =
    rectangle(103, 8.98, 6.3, 1, 0.5, "007D79") +
    rectangle(104, 10.08, 6.15, 1, 0.15, "007D79") +
    rectangle(105, 11.18, 6.15, 1, 0.075, "D9523D");
  add(
    tree,
    `<mc:AlternateContent xmlns:cx="${chartEx}"><mc:Choice Requires="cx">${waterfall}</mc:Choice><mc:Fallback>${fallback}</mc:Fallback></mc:AlternateContent>`,
  );
}
export async function boundaries(zip: JSZip) {
  zip.file(
    "ppt/diagrams/_rels/data1.xml.rels",
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdDrawing" Type="${drawingRel}" Target="drawing1.xml"/></Relationships>`,
  );
  zip.file("ppt/media/tone.wav", sineWave());
  await edit(zip, "ppt/slides/_rels/slide11.xml.rels", (root) => {
    add(root, `<Relationship Id="rIdAudio" Type="${rel}/audio" Target="../media/tone.wav"/>`);
    add(
      root,
      '<Relationship Id="rIdMedia" Type="http://schemas.microsoft.com/office/2007/relationships/media" Target="../media/tone.wav"/>',
    );
  });
  await edit(zip, "[Content_Types].xml", (root) => {
    // pptxgenjs 按页数声明母版，但多页可以共用同一份母版文件。
    for (const entry of Array.from(root.children)) {
      const part = entry.getAttribute("PartName");
      if (part?.startsWith("/ppt/slideMasters/") && !zip.file(part.slice(1)))
        root.removeChild(entry);
    }
    add(root, '<Default Extension="wav" ContentType="audio/wav"/>');
    for (const part of parts)
      add(
        root,
        `<Override PartName="/ppt/${part.name}.xml" ContentType="application/${part.mime}"/>`,
      );
  });
  await edit(zip, "ppt/slides/_rels/slide12.xml.rels", (root) => {
    for (const part of parts) {
      zip.file("ppt/" + part.name + ".xml", part.xml);
      add(
        root,
        `<Relationship Id="rId${part.id}" Type="${part.type}" Target="../${part.name}.xml"/>`,
      );
    }
  });
  await edit(zip, "ppt/slides/slide12.xml", effects);
  await edit(zip, "ppt/slideLayouts/slideLayout1.xml", (root) =>
    add(get(root, "p:spTree"), rectangle(150, 0, 7.42, 40 / 3, 0.08, "08A899")),
  );
}
