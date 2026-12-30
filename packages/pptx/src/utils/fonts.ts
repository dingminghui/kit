import type {
  PptxElement,
  PptxFontMap,
  PptxFontSource,
  PptxSlideData,
  PptxWebFontSource,
} from "../types.js";

const GENERIC_FAMILIES = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
  "emoji",
  "math",
]);

const STYLE_ATTR_RE = /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const FONT_FAMILY_DECL_RE = /(?:^|;)\s*font-family\s*:\s*([^;]+)/gi;
const FONT_PROBE_TEXT = "mmmmmmmmmmlliMW0123456789中文偏头痛测试";
const FONT_PROBE_BASELINES = ["monospace", "serif", "sans-serif"] as const;
const FONT_PROBE_SIZE = "48px";

const YAHEI_FONT_FACES: readonly PptxWebFontSource[] = [
  {
    weight: "400",
    local: [
      "Microsoft YaHei",
      "PingFang SC",
      "Hiragino Sans GB",
      "Noto Sans CJK SC",
      "WenQuanYi Zen Hei",
    ],
  },
  {
    weight: "700",
    local: [
      "Microsoft YaHei Bold",
      "PingFang SC Semibold",
      "PingFang SC Medium",
      "Hiragino Sans GB W6",
      "Noto Sans CJK SC Bold",
      "WenQuanYi Zen Hei",
    ],
  },
];

/**
 * 与后端 PPT-safe 白名单及 `fonts.conf` 对齐的跨平台渲染替身映射表。
 * 仅在渲染层通过 `@font-face` 生效，不改写原始文档数据，导出仍保留原字体名。
 *
 * 浏览器 WebFont 扩展说明：
 * 可通过 `createPptxFontMap` 传入自托管或 CDN 的 `.woff2` / `.ttf` 字体地址，使未安装本机字体的浏览器也能直接加载目标字体。
 * 注意：当前逻辑未做商业字体版权限制；上线公网环境时，若加载微软雅黑/宋体/Calibri 等商业字体需自行确认授权，
 * 或替换为开源同度量字体（Noto Sans/Serif SC、LXGW WenKai、Carlito、Caladea、Liberation），中文字体建议配合 `unicodeRange` 分片加载。
 */
export const DEFAULT_PPTX_FONT_MAP: PptxFontMap = {
  "Microsoft YaHei": YAHEI_FONT_FACES,
  微软雅黑: YAHEI_FONT_FACES,
  SimHei:
    '"SimHei", "Heiti SC", "PingFang SC", "Noto Sans CJK SC", "WenQuanYi Zen Hei", sans-serif',
  黑体: '"SimHei", "Heiti SC", "PingFang SC", "Noto Sans CJK SC", "WenQuanYi Zen Hei", sans-serif',
  DengXian: '"DengXian", "PingFang SC", "Noto Sans CJK SC", "WenQuanYi Zen Hei", sans-serif',
  等线: '"DengXian", "PingFang SC", "Noto Sans CJK SC", "WenQuanYi Zen Hei", sans-serif',
  SimSun: '"SimSun", "Songti SC", "STSong", "Noto Serif CJK SC", "AR PL UMing CN", serif',
  宋体: '"SimSun", "Songti SC", "STSong", "Noto Serif CJK SC", "AR PL UMing CN", serif',
  KaiTi: '"KaiTi", "Kaiti SC", "STKaiti", "AR PL UKai CN", "Noto Serif CJK SC", serif',
  楷体: '"KaiTi", "Kaiti SC", "STKaiti", "AR PL UKai CN", "Noto Serif CJK SC", serif',
  FangSong:
    '"FangSong", "STFangsong", "FangSong_GB2312", "AR PL UKai CN", "Noto Serif CJK SC", serif',
  仿宋: '"FangSong", "STFangsong", "FangSong_GB2312", "AR PL UKai CN", "Noto Serif CJK SC", serif',
  Calibri: '"Calibri", "Carlito", "Helvetica Neue", "Arial", "Liberation Sans", sans-serif',
  "Segoe UI": '"Segoe UI", "SF Pro Text", "Helvetica Neue", "Liberation Sans", "Arial", sans-serif',
  Arial: '"Arial", "Helvetica Neue", "Liberation Sans", "DejaVu Sans", sans-serif',
  Verdana: '"Verdana", "DejaVu Sans", "Liberation Sans", sans-serif',
  "Trebuchet MS": '"Trebuchet MS", "Helvetica Neue", "Liberation Sans", sans-serif',
  Cambria: '"Cambria", "Caladea", "Georgia", "Liberation Serif", serif',
  "Times New Roman": '"Times New Roman", "Times", "Liberation Serif", "DejaVu Serif", serif',
  Georgia: '"Georgia", "Liberation Serif", "DejaVu Serif", serif',
  Palatino: '"Palatino", "Palatino Linotype", "Book Antiqua", "Liberation Serif", serif',
  Garamond: '"Garamond", "Times New Roman", "Liberation Serif", serif',
  Consolas: '"Consolas", "Menlo", "Monaco", "Liberation Mono", "DejaVu Sans Mono", monospace',
  "Courier New": '"Courier New", "Menlo", "Liberation Mono", "DejaVu Sans Mono", monospace',
  Impact: '"Impact", "Arial Black", "Helvetica Neue", "DejaVu Sans Bold", sans-serif',
  "Arial Black": '"Arial Black", "Helvetica Neue", "Liberation Sans Bold", sans-serif',
};

/** 在默认替身映射基础上叠加宿主自定义的 WebFont 或本地字体映射。 */
export function createPptxFontMap(overrides?: PptxFontMap): PptxFontMap {
  if (!overrides) return { ...DEFAULT_PPTX_FONT_MAP };
  return { ...DEFAULT_PPTX_FONT_MAP, ...overrides };
}

export function stripFontQuotes(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return trimmed.slice(1, -1).trim();
    }
  }
  return trimmed;
}

function escapeCssString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export function isGenericFamily(name: string): boolean {
  return GENERIC_FAMILIES.has(name.toLowerCase());
}

function formatCssFamily(name: string): string {
  if (isGenericFamily(name)) return name;
  return `"${escapeCssString(name)}"`;
}

function isSafeFontUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || /[\r\n"'()\\]/.test(trimmed)) return false;
  if (/^(javascript|vbscript):/i.test(trimmed)) return false;
  return true;
}

function extractLocalCandidates(source: PptxFontSource): string[] {
  if (typeof source === "string") {
    return parseFontFamilyList(source).filter((name) => !isGenericFamily(name));
  }
  const list = Array.isArray(source) ? source : [source];
  const result: string[] = [];
  const seen = new Set<string>();
  for (const face of list) {
    if (!face.local) continue;
    const rawList = Array.isArray(face.local) ? face.local : [face.local];
    for (const item of rawList) {
      for (const name of parseFontFamilyList(item)) {
        if (isGenericFamily(name)) continue;
        const key = name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        result.push(name);
      }
    }
  }
  return result;
}

function hasSafeWebFontUrl(source: PptxFontSource): boolean {
  if (typeof source === "string") return false;
  const list = Array.isArray(source) ? source : [source];
  return list.some((face) => Boolean(face.url && isSafeFontUrl(face.url)));
}

function buildFaceRule(source: string, face: PptxWebFontSource): string | null {
  const srcParts: string[] = [];
  for (const name of extractLocalCandidates(face)) {
    srcParts.push(`local("${escapeCssString(name)}")`);
  }
  if (face.url && isSafeFontUrl(face.url)) {
    const format = face.format?.trim();
    const urlPart = format
      ? `url("${face.url.trim()}") format("${escapeCssString(format)}")`
      : `url("${face.url.trim()}")`;
    srcParts.push(urlPart);
  }
  if (!srcParts.length) return null;

  const descriptors: string[] = [
    `font-family: "${escapeCssString(source)}"`,
    `src: ${srcParts.join(", ")}`,
  ];
  if (face.weight?.trim()) descriptors.push(`font-weight: ${face.weight.trim()}`);
  if (face.style?.trim()) descriptors.push(`font-style: ${face.style.trim()}`);
  if (face.unicodeRange?.trim()) descriptors.push(`unicode-range: ${face.unicodeRange.trim()}`);
  return `@font-face { ${descriptors.join("; ")}; }`;
}

function findMappedSource(source: string, fontMap: PptxFontMap): PptxFontSource | undefined {
  if (Object.hasOwn(fontMap, source)) return fontMap[source];
  const lower = source.toLowerCase();
  for (const [key, value] of Object.entries(fontMap)) {
    if (stripFontQuotes(key).toLowerCase() === lower) return value;
  }
  return undefined;
}

export function parseFontFamilyList(value: string): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const part of value.split(",")) {
    const cleaned = stripFontQuotes(part);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

export function resolveFontFamily(fontFamily: string, fontMap?: PptxFontMap): string {
  if (!fontMap) return fontFamily;
  const entries = parseFontFamilyList(fontFamily);
  if (!entries.length) return fontFamily;

  const resolved: string[] = [];
  const seen = new Set<string>();
  const pushUnique = (family: string) => {
    const key = family.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    resolved.push(formatCssFamily(family));
  };

  for (const family of entries) {
    pushUnique(family);
    const mapped = findMappedSource(family, fontMap);
    if (!mapped) continue;
    const candidates =
      typeof mapped === "string" ? parseFontFamilyList(mapped) : extractLocalCandidates(mapped);
    for (const candidate of candidates) {
      pushUnique(candidate);
    }
  }
  return resolved.join(", ");
}

/**
 * 为映射表生成 `@font-face` 规则（支持 `local()` 与 WebFont `url()`）。
 * 仅在渲染层生效，不改写原始 presentation 数据，从而保证导出时保留原字体名。
 */
export function buildFontMapCss(fontMap?: PptxFontMap): string {
  if (!fontMap) return "";
  const rules: string[] = [];
  for (const [rawSource, mapped] of Object.entries(fontMap)) {
    const source = stripFontQuotes(rawSource);
    if (!source || isGenericFamily(source)) continue;

    if (typeof mapped === "string") {
      const locals = extractLocalCandidates(mapped).map(
        (name) => `local("${escapeCssString(name)}")`,
      );
      if (locals.length) {
        rules.push(
          `@font-face { font-family: "${escapeCssString(source)}"; src: ${locals.join(", ")}; }`,
        );
      }
      continue;
    }

    const faces = Array.isArray(mapped) ? mapped : [mapped];
    for (const face of faces) {
      const rule = buildFaceRule(source, face);
      if (rule) rules.push(rule);
    }
  }
  return rules.join("\n");
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&amp;/gi, "&");
}

function readRegisteredFontFaceState(family: string): "loaded" | "error" | "none" {
  if (typeof document === "undefined" || !document.fonts) return "none";
  const target = family.toLowerCase();
  let matched = 0;
  let errored = 0;
  for (const face of document.fonts) {
    if (stripFontQuotes(face.family).toLowerCase() !== target) continue;
    matched++;
    if (face.status === "loaded") return "loaded";
    if (face.status === "error") errored++;
  }
  if (matched > 0 && errored === matched) return "error";
  return "none";
}

/**
 * 浏览器规范下 `document.fonts.check()` 仅校验 `@font-face` 注册表，
 * 对未注册的本地缺失字体也会返回 `true`；因此改用 Canvas 2D 基线宽度对比检测系统字体。
 */
function createBrowserFontChecker(): ((family: string) => boolean) | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const baselineWidths = FONT_PROBE_BASELINES.map((base) => {
    ctx.font = `${FONT_PROBE_SIZE} ${base}`;
    return ctx.measureText(FONT_PROBE_TEXT).width;
  });
  const cache = new Map<string, boolean>();

  return (family: string) => {
    const key = family.toLowerCase();
    const cached = cache.get(key);
    if (cached !== undefined) return cached;

    if (readRegisteredFontFaceState(family) === "loaded") {
      cache.set(key, true);
      return true;
    }

    const quoted = `"${escapeCssString(family)}"`;
    let detected = false;
    for (let i = 0; i < FONT_PROBE_BASELINES.length; i++) {
      ctx.font = `${FONT_PROBE_SIZE} ${quoted}, ${FONT_PROBE_BASELINES[i]}`;
      const width = ctx.measureText(FONT_PROBE_TEXT).width;
      if (Math.abs(width - baselineWidths[i]) > 0.1) {
        detected = true;
        break;
      }
    }
    cache.set(key, detected);
    return detected;
  };
}

export function detectMissingFonts(
  usedFonts: readonly string[],
  fontMap?: PptxFontMap,
  checkFont?: (family: string) => boolean,
): string[] {
  if (!usedFonts.length) return [];
  const checker = checkFont ?? createBrowserFontChecker();
  // SSR 或无 Canvas 2D 环境无法检测系统字体，直接安全跳过。
  if (!checker) return [];

  const missing: string[] = [];
  const seen = new Set<string>();
  for (const raw of usedFonts) {
    const font = stripFontQuotes(raw);
    if (!font || isGenericFamily(font)) continue;
    const key = font.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    if (checker(font)) continue;
    const mapped = fontMap ? findMappedSource(font, fontMap) : undefined;
    if (mapped) {
      if (hasSafeWebFontUrl(mapped) && readRegisteredFontFaceState(font) !== "error") continue;
      const candidates = extractLocalCandidates(mapped);
      if (candidates.some((name) => checker(name))) continue;
    }
    missing.push(font);
  }
  return missing;
}

function collectFontsFromHtml(html: string, seen: Set<string>, out: string[]) {
  if (!html || !html.includes("font-family")) return;
  for (const attrMatch of html.matchAll(STYLE_ATTR_RE)) {
    const rawStyle = attrMatch[1] ?? attrMatch[2] ?? "";
    if (!rawStyle.includes("font-family")) continue;
    const style = decodeHtmlEntities(rawStyle);
    for (const declMatch of style.matchAll(FONT_FAMILY_DECL_RE)) {
      for (const font of parseFontFamilyList(declMatch[1])) {
        if (isGenericFamily(font)) continue;
        const key = font.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(font);
      }
    }
  }
}

function collectFontsFromElements(
  elements: readonly PptxElement[],
  seen: Set<string>,
  out: string[],
) {
  for (const item of elements) {
    if (item.type === "text" || item.type === "shape") {
      if (item.content) collectFontsFromHtml(item.content, seen, out);
    } else if (item.type === "table") {
      for (const row of item.data) {
        for (const cell of row) {
          if (cell.text) collectFontsFromHtml(cell.text, seen, out);
        }
      }
    } else if (item.type === "group") {
      collectFontsFromElements(item.elements, seen, out);
    }
  }
}

/** 合并初始解析字体与当前幻灯片内容中的字体，确保编辑态新增字体能触发缺字检测。 */
export function collectPresentationFonts(
  baseFonts: readonly string[] | undefined,
  slides: readonly PptxSlideData[] | undefined,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of baseFonts ?? []) {
    const font = stripFontQuotes(raw);
    if (!font || isGenericFamily(font)) continue;
    const key = font.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(font);
  }
  for (const slide of slides ?? []) {
    collectFontsFromElements(slide.layoutElements, seen, out);
    collectFontsFromElements(slide.elements, seen, out);
  }
  return out;
}
