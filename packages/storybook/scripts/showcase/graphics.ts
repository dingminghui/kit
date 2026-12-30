import type pptxgen from "pptxgenjs";
import { badge, coast, contours } from "./assets.js";
import { block, coral, heading, ink, label, shadow, teal, text, white } from "./layout.js";

function cover(slide: pptxgen.Slide) {
  slide.background = { color: ink };
  block(slide, "潮眼", 7.28, 0.61, 5.36, 5.36, teal, {}, "ellipse");
  block(
    slide,
    "玻璃",
    0.71,
    1.32,
    8.1,
    4.85,
    white,
    {
      fill: { color: white, transparency: 86 },
      line: { color: white, transparency: 58, width: 1 },
      shadow: { ...shadow },
    },
    "roundRect",
  );
  text(slide, "@kit/pptx", 1.22, 1.95, 6, 0.5, 23, { color: "A0F5DD", bold: true });
  text(slide, "海岸观测手册", 1.18, 2.72, 7.5, 1.05, 54, {
    bold: true,
    color: white,
    objectName: "Title",
  });
  text(slide, "Coastal Observatory", 1.23, 3.87, 7, 0.6, 28, { color: white });
  text(slide, "演示文稿的编辑功能与导出边界", 1.24, 5.02, 7, 0.48, 18, { color: white });
  slide.addNotes(
    "请先观察右侧光晕与卡片交叠处的透明度。随后用模拟观测数据演示排版、编辑与导出，最后对照第十二页核验降级报告。",
  );
}

function typography(slide: pptxgen.Slide) {
  heading(
    slide,
    "观测日志的文字排版",
    "对照化学式与指数的基线，再检查列表缩进、段落对齐和竖排方向。",
  );
  text(
    slide,
    [
      { text: "E = mc" },
      { text: "2", options: { superscript: true, color: coral } },
      { text: "     10" },
      { text: "−6", options: { superscript: true, color: coral } },
      { text: "     H" },
      { text: "2", options: { subscript: true, color: teal } },
      { text: "O     CO" },
      { text: "2", options: { subscript: true, color: teal } },
    ],
    0.66,
    1.7,
    10.8,
    0.76,
    32,
    { objectName: "上下标" },
  );
  text(
    slide,
    [
      { text: "南湾站  ", options: { bold: true } },
      { text: "Bay 04     ", options: { italic: true, color: teal } },
      { text: "初测 3.2 m", options: { strike: "sngStrike", color: "687F89" } },
      { text: "     复测 3.6 m", options: { highlight: "FFE0AC", bold: true } },
      { text: "     已复核", options: { underline: { style: "sng" }, color: coral } },
    ],
    0.66,
    2.65,
    10.9,
    0.55,
    20,
  );
  text(slide, "采样前校准水位计\n记录潮位与采样时间", 0.68, 3.57, 5, 1, 17, {
    bullet: { type: "number" },
    paraSpaceAfter: 6,
  });
  text(slide, "时间统一使用北京时间\n潮位以本站基准面为零点", 6.06, 3.57, 5.4, 1, 17, {
    bullet: true,
    paraSpaceAfter: 6,
  });
  text(slide, "南湾站交接记录", 0.67, 4.92, 3.45, 0.42, 15, { align: "left", bold: true });
  text(slide, "白班观测组", 4.19, 4.92, 3.45, 0.42, 15, { align: "center", bold: true });
  text(slide, "六月十二日", 7.8, 4.92, 3.45, 0.42, 15, { align: "right", bold: true });
  text(
    slide,
    "上午风浪较大，浮标读数波动明显。值班员在退潮后重新校准仪器，复测结果与岸边标尺一致。交接时请一并移交两次记录。",
    0.67,
    5.47,
    10.6,
    0.77,
    15,
    { align: "justify" },
  );
  text(slide, "查看海洋观测资料", 0.67, 6.47, 4, 0.38, 14, {
    hyperlink: { url: "https://oceanservice.noaa.gov/" },
    underline: { style: "sng" },
  });
  text(slide, "KitDisplayPro-Missing", 6.1, 6.47, 5.15, 0.38, 15, {
    align: "right",
    fontFace: "KitDisplayPro-Missing",
    color: teal,
  });
  text(slide, "沿海水文观测日志", 11.88, 1.72, 0.58, 5.1, 23, {
    vert: "eaVert",
    align: "center",
    bold: true,
    fill: { color: ink },
    color: white,
  });
  slide.addNotes(
    "双击第一行，分别选中指数与下标。打开字体替身映射，确认右下角的 KitDisplayPro-Missing 在缺失字体列表中。",
  );
}

export const gradients = [0, 45, 135, "circle", "rect"] as const;
export const patterns = ["diagCross", "horz", "wave", "divot"];
function fills(slide: pptxgen.Slide) {
  heading(
    slide,
    "海图色带、纹理与方向",
    "上排比较色标方向和透明度。中排比较填充图案，下排检查边框、阴影和文字方向。",
  );
  gradients.forEach((kind, i) => {
    const x = 0.65 + i * 2.45;
    block(slide, "渐变" + i, x, 1.79, 2.2, 1.13, teal);
    const name = typeof kind === "number" ? kind + "°" : { circle: "径向", rect: "矩形" }[kind];
    label(slide, name, x, 3, 2.2);
  });
  patterns.forEach((name, i) => {
    const x = 0.65 + i * 3.08;
    block(slide, name, x, 3.64, 2.8, 0.92, teal);
    label(slide, name, x, 4.65, 2.8);
  });
  const dash = ["solid", "dash", "sysDot"] as const;
  ["实线", "虚线", "点线", "水平翻转", "垂直翻转"].forEach((title, i) => {
    text(slide, title, 0.76 + 2.45 * i, 5.78, 1.97, 0.78, 15, {
      shape: (["rect", "rect", "rect", "rightArrow", "upArrow"] as const)[i],
      fill: { color: white },
      bold: true,
      shadow: { ...shadow },
      align: "center",
      line: { color: teal, width: 2, dashType: dash[i % 3] },
      rotate: [15, 340, 0, 0, 0][i],
      flipH: i === 3,
      flipV: i === 4,
    });
  });
}

export const connectors = ["straightConnector1", "bentConnector3", "straightConnector1"] as const;
function geometry(slide: pptxgen.Slide) {
  heading(
    slide,
    "海图符号与航线连接符",
    "前两排对照预设轮廓与自定义海浪路径。下方的箭头标出起点和终点。",
  );
  const names: pptxgen.SHAPE_NAME[] = [
    "roundRect",
    "ellipse",
    "triangle",
    "rtTriangle",
    "diamond",
    "hexagon",
    "pentagon",
    "chevron",
    "rightArrow",
    "foldedCorner" as pptxgen.SHAPE_NAME,
    "star5",
    "rect",
  ];
  names.forEach((name, i) => {
    const x = 0.62 + (i % 6) * 2.04,
      y = 1.81 + Math.floor(i / 6) * 1.78;
    const title = i === 11 ? "custGeom" : name;
    block(slide, title, x + 0.33, y, 1.15, 1, [teal, "27B9AC", "155075", coral][i % 4], {}, name);
    label(slide, title, x, y + 1.06, 1.81);
  });
  const ends = ["triangle", "stealth", "diamond", "oval", "arrow"] as const;
  connectors.forEach((kind, i) => {
    const x = 0.87 + i * 4.17;
    slide.addShape("line", {
      objectName: "航线" + i,
      x,
      y: 5.64,
      w: 3.22,
      h: i === 1 ? 0.52 : 0,
      line: {
        color: ink,
        width: 3,
        beginArrowType: ends[i * 2],
        endArrowType: ends[(i * 2 + 1) % 5],
      },
    });
    label(slide, kind, x, 6.44, 3.22);
  });
}

export const masks = ["ellipse", "roundRect", "hexagon", "chevron", "diamond"];
function pictures(slide: pptxgen.Slide) {
  heading(
    slide,
    "海岸图像的裁切与遮罩",
    "比较灯塔和太阳的位置。打开第二张图的裁切器，可恢复四边裁去的范围。",
  );
  const titles = ["海岸原图", "四边裁切", "45% 不透明度", "形状图片填充"];
  titles.forEach((title, i) => {
    const x = 0.65 + i * 3.08;
    slide.addImage({
      data: coast,
      objectName: "海岸" + i,
      x,
      y: 1.78,
      w: 2.78,
      h: 1.74,
      transparency: i === 2 ? 55 : 0,
    });
    label(slide, title, x, 3.66, 2.78);
  });
  [...masks, "旋转与翻转"].forEach((title, i) => {
    const x = 0.63 + i * 2.05;
    slide.addImage({
      data: i % 2 ? badge : contours,
      objectName: title,
      x: x + 0.13,
      y: 4.57,
      w: 1.56,
      h: 1.56,
      rotate: i === 5 ? 15 : 0,
      flipH: i === 5,
    });
    label(slide, title, x, 6.41, 1.82);
  });
}

export function graphics(deck: pptxgen) {
  for (const render of [cover, typography, fills, geometry, pictures]) render(deck.addSlide());
}
