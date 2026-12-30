import { isGenericFamily, parseFontFamilyList, stripFontQuotes } from "../fonts.js";

const SYSTEM_FONTS = new Set(["system-ui", "-apple-system", "blinkmacsystemfont"]);

// 与后端 svg_to_pptx/drawingml/utils.py 保持一致，避免前端导出写入单平台字体。
const EA_FONTS = new Set([
  "pingfang sc",
  "pingfang tc",
  "pingfang hk",
  "microsoft yahei",
  "microsoft yahei ui",
  "microsoft jhenghei",
  "microsoft jhenghei ui",
  "simsun",
  "simhei",
  "fangsong",
  "kaiti",
  "stkaiti",
  "微软雅黑",
  "宋体",
  "黑体",
  "等线",
  "楷体",
  "仿宋",
  "幼圆",
  "隶书",
  "微软雅黑ui",
  "华文楷体",
  "华文细黑",
  "华文宋体",
  "华文仿宋",
  "华文中宋",
  "苹方",
  "苹方-简",
  "苹方-繁",
  "冬青黑体",
  "思源黑体",
  "思源宋体",
  "stheiti",
  "stsong",
  "stfangsong",
  "stxihei",
  "stzhongsong",
  "hiragino sans",
  "hiragino sans gb",
  "hiragino mincho pron",
  "hiragino kaku gothic pron",
  "hiragino kaku gothic pro",
  "hiragino mincho pro",
  "noto sans sc",
  "noto sans tc",
  "noto serif sc",
  "noto serif tc",
  "noto sans cjk sc",
  "noto serif cjk sc",
  "noto sans jp",
  "noto serif jp",
  "noto sans cjk jp",
  "source han sans sc",
  "source han sans tc",
  "source han serif sc",
  "source han serif tc",
  "source han sans jp",
  "source han serif jp",
  "wenquanyi micro hei",
  "wenquanyi zen hei",
  "youyuan",
  "lisu",
  "huawenkaiti",
  "songti sc",
  "songti tc",
  "kaiti sc",
  "dengxian",
  "dengxian light",
  "dengxian bold",
  "stxingkai",
  "stliti",
  "stxinwei",
  "sthupo",
  "stcaiyun",
  "fzshuti",
  "fzyaoti",
  "dfkai-sb",
  "mingliu",
  "pmingliu",
  "yu gothic",
  "yu gothic ui",
  "yu mincho",
  "meiryo",
  "meiryo ui",
  "メイリオ",
  "ms gothic",
  "ms mincho",
  "ms pgothic",
  "ms pmincho",
  "ms ui gothic",
  "malgun gothic",
  "gulim",
  "dotum",
  "batang",
  "noto sans kr",
  "noto serif kr",
]);

const FONT_FALLBACK_WIN: Record<string, string> = {
  "pingfang sc": "Microsoft YaHei",
  "pingfang tc": "Microsoft JhengHei",
  "pingfang hk": "Microsoft JhengHei",
  苹方: "Microsoft YaHei",
  "苹方-简": "Microsoft YaHei",
  "苹方-繁": "Microsoft JhengHei",
  "hiragino sans": "Microsoft YaHei",
  "hiragino sans gb": "Microsoft YaHei",
  "hiragino mincho pron": "SimSun",
  stheiti: "SimHei",
  stsong: "SimSun",
  stkaiti: "KaiTi",
  "kaiti sc": "KaiTi",
  stfangsong: "FangSong",
  stxihei: "Microsoft YaHei",
  stzhongsong: "SimSun",
  "songti sc": "SimSun",
  "songti tc": "SimSun",
  "noto sans sc": "Microsoft YaHei",
  "noto sans cjk sc": "Microsoft YaHei",
  "noto sans tc": "Microsoft JhengHei",
  "noto serif sc": "SimSun",
  "noto serif cjk sc": "SimSun",
  "noto serif tc": "SimSun",
  メイリオ: "Meiryo",
  "source han sans sc": "Microsoft YaHei",
  "source han sans tc": "Microsoft JhengHei",
  "source han serif sc": "SimSun",
  "source han serif tc": "SimSun",
  "source han sans jp": "Noto Sans JP",
  "source han serif jp": "Noto Serif JP",
  "wenquanyi micro hei": "Microsoft YaHei",
  "wenquanyi zen hei": "Microsoft YaHei",
  "sf pro": "Segoe UI",
  "sf pro display": "Segoe UI",
  "sf pro text": "Segoe UI",
  "sf mono": "Consolas",
  menlo: "Consolas",
  monaco: "Consolas",
  "helvetica neue": "Arial",
  helvetica: "Arial",
  roboto: "Segoe UI",
  ubuntu: "Segoe UI",
  "liberation sans": "Arial",
  "liberation serif": "Times New Roman",
  "liberation mono": "Consolas",
  "dejavu sans": "Segoe UI",
  "dejavu serif": "Times New Roman",
  "dejavu sans mono": "Consolas",
};

const GENERIC_EXPORT_FONT_MAP: Record<string, string> = {
  monospace: "Consolas",
  "sans-serif": "Segoe UI",
  serif: "Times New Roman",
};

const SERIF_LATIN_FONTS = new Set([
  "times new roman",
  "georgia",
  "garamond",
  "palatino",
  "palatino linotype",
  "book antiqua",
  "cambria",
  "simsun",
  "liberation serif",
  "dejavu serif",
]);

export interface ExportFontPair {
  latin: string;
  ea: string;
}

export function hasCjkChar(text: string): boolean {
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (
      (cp >= 0x4e00 && cp <= 0x9fff) ||
      (cp >= 0x3400 && cp <= 0x4dbf) ||
      (cp >= 0x2e80 && cp <= 0x2eff) ||
      (cp >= 0x3000 && cp <= 0x303f) ||
      (cp >= 0xff00 && cp <= 0xffef) ||
      (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0x20000 && cp <= 0x2a6df)
    ) {
      return true;
    }
  }
  return false;
}

export function isEastAsianFont(font: string): boolean {
  return EA_FONTS.has(stripFontQuotes(font).toLowerCase());
}

/**
 * 将 CSS `font-family` 解析为 PPTX 导出使用的 Windows 安全 Latin / EA 字体对。
 * 规则与后端 `svg_to_pptx/drawingml/utils.py#parse_font_family` 对齐。
 */
export function resolveExportFonts(fontFamily: string): ExportFontPair | null {
  const entries = parseFontFamilyList(fontFamily);
  if (!entries.length) return null;

  let latin: string | undefined;
  let ea: string | undefined;

  for (const font of entries) {
    const lower = font.toLowerCase();
    if (SYSTEM_FONTS.has(lower)) continue;
    if (Object.hasOwn(GENERIC_EXPORT_FONT_MAP, lower)) {
      latin ??= GENERIC_EXPORT_FONT_MAP[lower];
      continue;
    }
    if (isGenericFamily(font) || /[<>&"]/.test(font)) continue;

    const winFont = FONT_FALLBACK_WIN[lower] ?? font;
    if (EA_FONTS.has(lower)) {
      ea ??= winFont;
    } else {
      latin ??= winFont;
    }
  }

  if (!latin && !ea) return null;
  if (!latin && ea) latin = ea;
  const finalLatin = latin ?? "Segoe UI";
  const finalEa =
    ea ?? (SERIF_LATIN_FONTS.has(finalLatin.toLowerCase()) ? "SimSun" : "Microsoft YaHei");
  return { latin: finalLatin, ea: finalEa };
}
