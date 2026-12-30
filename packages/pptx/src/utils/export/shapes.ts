import type PptxGenJS from "pptxgenjs";
import type { Warn } from "./styles.js";

// 处理 OOXML / 常见别名与 pptxgenjs ShapeType 枚举名之间的差异。
const SHAPE_ALIASES: Record<string, keyof typeof PptxGenJS.ShapeType> = {
  straightconnector1: "line",
  rectangle: "rect",
  roundedrectangle: "roundRect",
  roundrectangle: "roundRect",
  oval: "ellipse",
  isoscelestriangle: "triangle",
  righttriangle: "rtTriangle",
  cross: "plus",
  foldedcorner: "folderCorner",
  nosymbol: "noSmoking",
  tear: "teardrop",
  doublebrace: "bracePair",
  doublebracket: "bracketPair",
  downribbon: "ribbon",
  upribbon: "ribbon2",
  curveddownribbon: "ellipseRibbon",
  curvedupribbon: "ellipseRibbon2",
  explosion1: "irregularSeal1",
  explosion2: "irregularSeal2",
  diagonalstripe: "diagStripe",
  uturnarrow: "uturnArrow",
  balloon: "wedgeRoundRectCallout",
  rectangularcallout: "wedgeRectCallout",
  roundedrectangularcallout: "wedgeRoundRectCallout",
  ovalcallout: "wedgeEllipseCallout",
  regularpentagon: "pentagon",
  arrow: "rightArrow",
  star: "star5",
  smiley: "smileyFace",
  lightning: "lightningBolt",
  callout4: "callout3",
  bordercallout4: "borderCallout3",
  accentcallout4: "accentCallout3",
  accentbordercallout4: "accentBorderCallout3",
  linecallout1: "borderCallout1",
  linecallout2: "borderCallout2",
  linecallout3: "borderCallout3",
};

const lowerKeyCache = new WeakMap<
  typeof PptxGenJS.ShapeType,
  Map<string, keyof typeof PptxGenJS.ShapeType>
>();

function getLowerKeyMap(shapes: typeof PptxGenJS.ShapeType) {
  const cached = lowerKeyCache.get(shapes);
  if (cached) return cached;
  const map = new Map<string, keyof typeof PptxGenJS.ShapeType>();
  for (const key of Object.keys(shapes)) {
    if (key === "custGeom") continue;
    map.set(key.toLowerCase(), key as keyof typeof PptxGenJS.ShapeType);
  }
  lowerKeyCache.set(shapes, map);
  return map;
}

export function findPresetShapeType(
  shapes: typeof PptxGenJS.ShapeType,
  rawName: string,
): PptxGenJS.SHAPE_NAME | undefined {
  const name = rawName.trim();
  if (!name || name === "custGeom" || name === "custom") return;
  if (Object.hasOwn(shapes, name)) return shapes[name as keyof typeof shapes];

  const normalized = name.replace(/[_-\s]+/g, "").toLowerCase();
  const alias = SHAPE_ALIASES[normalized];
  if (alias && Object.hasOwn(shapes, alias)) return shapes[alias];

  const lowerKey = getLowerKeyMap(shapes).get(normalized);
  if (lowerKey) return shapes[lowerKey];
}

export function fallbackShapeType(
  shapes: typeof PptxGenJS.ShapeType,
  rawName: string,
  warn: Warn,
): PptxGenJS.SHAPE_NAME {
  const label = rawName.trim() || "custom";
  warn(`形状「${label}」暂不支持导出，已替换为矩形`, "shape-fallback", "lossy");
  return shapes.rect;
}

export function resolveShapeType(
  shapes: typeof PptxGenJS.ShapeType,
  rawName: string,
  warn: Warn,
): PptxGenJS.SHAPE_NAME {
  return findPresetShapeType(shapes, rawName) ?? fallbackShapeType(shapes, rawName, warn);
}
