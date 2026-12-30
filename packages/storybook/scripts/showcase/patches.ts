import type { Element } from "@xmldom/xmldom";
import { formulas } from "./advanced.js";
import { connectors, gradients, masks, patterns } from "./graphics.js";
import { add, fragment, get, named, replace, serialize, transform } from "./xml.js";

function gradient(kind: (typeof gradients)[number], colors: string[], alpha = 100000) {
  const stops = colors
    .map(
      (color, i) =>
        `<a:gs pos="${Math.round((i * 100000) / (colors.length - 1))}"><a:srgbClr val="${color}"><a:alpha val="${i === 1 ? alpha : 100000}"/></a:srgbClr></a:gs>`,
    )
    .join("");
  const direction =
    typeof kind === "number"
      ? `<a:lin ang="${kind * 60000}" scaled="1"/>`
      : `<a:path path="${kind}"><a:fillToRect l="42000" t="33000" r="58000" b="67000"/></a:path>`;
  return `<a:gradFill rotWithShape="1"><a:gsLst>${stops}</a:gsLst>${direction}</a:gradFill>`;
}
export function cover(root: Element) {
  replace(
    get(get(root, "p:bgPr"), "a:solidFill"),
    gradient(45, ["091B36", "123453", "096C79", "30B39D"]),
  );
  replace(
    get(named(root, "潮眼"), "a:solidFill"),
    gradient("circle", ["FFF8D8", "F7AB78", "CC5961", "183A69"]),
  );
}
export function swatches(root: Element) {
  gradients.forEach((kind, i) =>
    replace(
      get(named(root, "渐变" + i), "a:solidFill"),
      gradient(kind, ["0A3658", "0FAEAC", "FFCB86", "EF7051"], 55000),
    ),
  );
  for (const name of patterns)
    replace(
      get(named(root, name), "a:solidFill"),
      `<a:pattFill prst="${name}"><a:fgClr><a:srgbClr val="097E80"/></a:fgClr><a:bgClr><a:srgbClr val="BCECE2"/></a:bgClr></a:pattFill>`,
    );
}
export function paths(root: Element) {
  replace(
    get(named(root, "custGeom"), "a:prstGeom"),
    `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="l" t="t" r="r" b="b"/><a:pathLst>
 <a:path w="120" h="100"><a:moveTo><a:pt x="0" y="70"/></a:moveTo>
 <a:cubicBezTo><a:pt x="35" y="68"/><a:pt x="44" y="0"/><a:pt x="108" y="10"/></a:cubicBezTo>
 <a:cubicBezTo><a:pt x="65" y="28"/><a:pt x="90" y="75"/><a:pt x="120" y="60"/></a:cubicBezTo>
 <a:lnTo><a:pt x="120" y="95"/></a:lnTo><a:lnTo><a:pt x="0" y="95"/></a:lnTo><a:close/></a:path></a:pathLst></a:custGeom>`,
  );
  connectors.forEach((kind, i) => {
    const line = named(root, "航线" + i);
    get(line, "a:prstGeom").setAttribute("prst", kind);
    replace(
      line,
      `<p:cxnSp><p:nvCxnSpPr>${serialize(get(line, "p:cNvPr"))}<p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr>${serialize(get(line, "p:spPr"))}</p:cxnSp>`,
    );
  });
}
function asFill(pic: Element) {
  const id = get(pic, "a:blip").getAttribute("r:embed");
  return `<a:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></a:blipFill>`;
}
export function pictures(root: Element) {
  const pic = named(root, "海岸1");
  const fill = get(pic, "p:blipFill");
  const rect = fragment(pic, '<a:srcRect l="26000" t="15000" r="6000" b="17000"/>');
  fill.insertBefore(rect, get(fill, "a:stretch"));
  masks.forEach((name) => get(named(root, name), "a:prstGeom").setAttribute("prst", name));
  const source = named(root, "海岸3");
  replace(
    source,
    `<p:sp><p:nvSpPr>${serialize(get(source, "p:cNvPr"))}<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${serialize(get(source, "a:xfrm"))}<a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom>${asFill(source)}</p:spPr></p:sp>`,
  );
}
export function groups(root: Element) {
  const tree = get(root, "p:spTree");
  function group(
    id: number,
    name: string,
    children: string[],
    box: [number, number, number, number],
    angle = 0,
  ) {
    const coords = transform(...box);
    const node = add(
      tree,
      `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm rot="${angle * 60000}">${coords}${coords.replace("a:off", "a:chOff").replace("a:ext", "a:chExt")}</a:xfrm></p:grpSpPr></p:grpSp>`,
    );
    for (const child of children) node.appendChild(named(tree, child));
  }
  group(100, "站点", ["站景", "题签", "站名", "站号"], [0.65, 1.86, 5.72, 4.78]);
  group(101, "清晨", ["卡片0", "时间0"], [7.08, 2, 4.05, 2.62], -6);
  group(104, "正午", ["卡片1", "时间1"], [7.73, 2.84, 4.05, 2.62]);
  group(102, "读数", ["潮位", "潮位标签"], [8.67, 4.58, 3.2, 1.5]);
  group(103, "晚班记录", ["卡片2", "时间2", "读数"], [8.38, 3.68, 4.05, 2.62]);
}
export function math(root: Element) {
  const preview = named(root, "公式预览");
  formulas.forEach(({ xml }, i) => {
    const shape = named(root, "公式" + i);
    const fallback = shape.cloneNode(true) as Element;
    if (!i) {
      fallback.removeChild(get(fallback, "p:txBody"));
      replace(get(fallback, "a:noFill"), asFill(preview));
    }
    const wrapper = replace(
      shape,
      `<mc:AlternateContent xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main"><mc:Choice Requires="a14"/><mc:Fallback/></mc:AlternateContent>`,
    );
    replace(
      get(shape, "a:p"),
      `<a:p><a:pPr algn="ctr"/><a14:m><m:oMathPara><m:oMath>${xml}</m:oMath></m:oMathPara></a14:m></a:p>`,
    );
    get(wrapper, "mc:Choice").appendChild(shape);
    get(wrapper, "mc:Fallback").appendChild(fallback);
  });
  preview.parentNode!.removeChild(preview);
}
export function media(root: Element) {
  const pic = named(root, "校准音");
  add(get(pic, "p:cNvPr"), '<a:hlinkClick action="ppaction://media"/>');
  const props = get(pic, "p:nvPr");
  add(props, '<a:audioFile r:link="rIdAudio"/>');
  add(
    props,
    '<p:extLst><p:ext uri="{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}"><p14:media r:embed="rIdMedia"/></p:ext></p:extLst>',
  );
}
