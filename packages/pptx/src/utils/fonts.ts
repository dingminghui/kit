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
  "fangsong",
]);

function stripQuotes(name: string): string {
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

function isGenericFamily(name: string): boolean {
  return GENERIC_FAMILIES.has(name.toLowerCase());
}

function formatCssFamily(name: string): string {
  if (isGenericFamily(name)) return name;
  return `"${escapeCssString(name)}"`;
}

function findMappedFallback(source: string, fontMap: Record<string, string>): string | undefined {
  if (Object.hasOwn(fontMap, source)) return fontMap[source];
  const lower = source.toLowerCase();
  for (const [key, value] of Object.entries(fontMap)) {
    if (stripQuotes(key).toLowerCase() === lower) return value;
  }
  return undefined;
}

export function parseFontFamilyList(value: string): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const part of value.split(",")) {
    const cleaned = stripQuotes(part);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

export function resolveFontFamily(fontFamily: string, fontMap?: Record<string, string>): string {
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
    const mapped = findMappedFallback(family, fontMap);
    if (!mapped) continue;
    for (const candidate of parseFontFamilyList(mapped)) {
      pushUnique(candidate);
    }
  }
  return resolved.join(", ");
}

/**
 * 为映射表生成 `@font-face` 的 `local()` 别名规则。
 * 仅在渲染层生效，不改写原始 presentation 数据，从而保证导出时保留原字体名。
 */
export function buildFontMapCss(fontMap?: Record<string, string>): string {
  if (!fontMap) return "";
  const rules: string[] = [];
  for (const [rawSource, rawFallback] of Object.entries(fontMap)) {
    const source = stripQuotes(rawSource);
    if (!source || isGenericFamily(source)) continue;
    const candidates = parseFontFamilyList(rawFallback).filter((name) => !isGenericFamily(name));
    if (!candidates.length) continue;
    const locals = candidates.map((name) => `local("${escapeCssString(name)}")`).join(", ");
    rules.push(`@font-face { font-family: "${escapeCssString(source)}"; src: ${locals}; }`);
  }
  return rules.join("\n");
}

export function detectMissingFonts(
  usedFonts: readonly string[],
  fontMap?: Record<string, string>,
  checkFont?: (family: string) => boolean,
): string[] {
  if (!usedFonts.length) return [];
  let checker = checkFont;
  if (!checker) {
    // SSR 或无 FontFaceSet 环境无法检测系统字体，直接安全跳过。
    if (typeof document === "undefined" || typeof document.fonts?.check !== "function") {
      return [];
    }
    checker = (family: string) => {
      try {
        return document.fonts.check(`12px "${escapeCssString(family)}"`);
      } catch {
        return true;
      }
    };
  }

  const missing: string[] = [];
  const seen = new Set<string>();
  for (const raw of usedFonts) {
    const font = stripQuotes(raw);
    if (!font || isGenericFamily(font)) continue;
    const key = font.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    if (checker(font)) continue;
    const mapped = fontMap ? findMappedFallback(font, fontMap) : undefined;
    if (mapped) {
      const candidates = parseFontFamilyList(mapped).filter((name) => !isGenericFamily(name));
      if (candidates.some((name) => checker(name))) continue;
    }
    missing.push(font);
  }
  return missing;
}
