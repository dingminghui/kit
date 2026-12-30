import { inferImageMime } from "../imageMime.js";
import type { AssetRegistry } from "../normalize.js";
import { decodeBase64DataUrl, parseImageDimensions } from "./imageSize.js";

export interface LoadedImage {
  data: string;
  width?: number;
  height?: number;
}

async function imageData(url: string, assets?: AssetRegistry): Promise<LoadedImage> {
  if (/^data:image\/[\w.+-]+;base64,/i.test(url)) {
    const bytes = decodeBase64DataUrl(url);
    const size = bytes ? parseImageDimensions(bytes) : undefined;
    return { data: url, width: size?.width, height: size?.height };
  }
  let blob = assets?.getBlob(url);
  if (!blob) {
    if (!url) throw new Error("缺少图片地址");
    const response = await fetch(url);
    if (!response.ok) throw new Error("图片读取失败");
    blob = await response.blob();
  }
  const rawMime = blob.type.split(";")[0];
  // OSS 等对象存储偶尔返回 application/octet-stream，按后缀兜底识别图片类型。
  const mime =
    rawMime && /^image\/[\w.+-]+$/i.test(rawMime) ? rawMime : (inferImageMime(url) ?? "image/png");
  if (!/^image\/[\w.+-]+$/i.test(mime) || !blob.size) throw new Error("图片格式无效");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const size = parseImageDimensions(bytes);
  const chunks: string[] = [];
  // 每块字节数为 3 的倍数，避免中间产生 base64 填充符。
  for (let i = 0; i < bytes.length; i += 24576)
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
  return {
    data: "data:" + mime + ";base64," + chunks.join(""),
    width: size?.width,
    height: size?.height,
  };
}

export function imageLoader(assets?: AssetRegistry) {
  const cache = new Map<string, Promise<LoadedImage | undefined>>();
  function load(url: string) {
    const existing = cache.get(url);
    if (existing) return existing;
    const data = imageData(url, assets).catch(() => undefined);
    cache.set(url, data);
    return data;
  }
  return async (url: string, fallback: string) => {
    const data = await load(url || fallback);
    if (!data && url && fallback) return load(fallback);
    return data;
  };
}

const mediaTypes = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  aac: "audio/aac",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  ogg: "audio/ogg",
  ogv: "video/ogg",
} as const;

export interface LoadedMedia {
  kind: "audio" | "video";
  bytes: Uint8Array;
  ext: string;
  mime: string;
}

const playIcon =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAgAAAAIAAgMAAACJFjxpAAAADFBMVEUwMDB1dXW6urr///8S2oYeAAAEhUlEQVR42u3csa2cQBRG4evnwAESSwMrUQCBQwICSthiKMAFUMyWsAEBoQMKsEQDBonAAbZLWGbmjo9k/S/e4JN2H3MY5vJh8N+HAAIIIIAAAggggAACCCCAAAIIIIAAAggggAACCCCAAAIIIIAAAggggAACCCCAAAIIIIAAAggggAACCCCAAAIIIIAAAggggAACCHDxcy8a0NGAz9/o38BAAwr8v+AnDShpwKfv9IWooQGfXzDAWhrwpacXoycNuOHL8Q8acKcBHy8YkCELAgH+WRDahAMNKGiAexYEA0oa4J0F4TcmDQ1wzoKIW7OWBvhmQczN6ZMG3GiAaxZEAe40wDML4nZIOhrgmAWRe0QDDShogF8WxAJKGuCWBdEblQ0N8MqC+K3algY4ZUHCZvWTBtxogE8WpADuNMAlC5KemHQ0wCML0p4ZDTSgoAEOWZAIKGlAehakPrhsaEByFiQ/um1pQGoWpD+8ftKAGw1IzAIHwJ0GpGWBxwmKjgYkZYHLGZKBBhQ0ICULfAAlDUjIAqeDTA0NiM8Cr6NcLQ2IzgK3w2xPGnCjAbFZ4Ae404DILHA8UdnRgLgs8DxTOtCAggZEZYEroKQBMVnge7C5oQERWeB8tLulAeFZ4H24/UkDbjQgOAvcAXcaEJoF/hMWHQ0IzIIMMyYDDShoQFgW5ACUNCAoC7IMOjU0ICQL8ox6tTQgIAsyDbs9acCNBlzPglyAOw24nAXZJi47GnA1C/LNnA40oKABF7MgI6CkAdeyIOfgc0MDLmVB1tHvlgZcyYK8w+9PGnCjAReyIDPgTgPeZ0HuNzB0NOBtFmR/B8VAAwoa8C4L8gNKGvAmC/7Bi1AaGkB/BbbAgD9fYcBOfwUVDDjoH+EIA056NZzg68DvHgas9JWwhgEbvRY8YMCvFwyY4eX47GHAAgfJmxDID9jpJKtgwGEwYIQBb0MgN2AyFvA+BDIDVoMBNQzYDAY8YMCVEMgKmI0FnD0MWIwFXAuBjIDdYEAFAw6DASMMuBoC2QCTsYDLIZALsBoMqGHAZjDgAQMCQiAPYDYWcPYwYDEWEBQCOQC7wYAKBhwGA0YYEBgC/oDJWEBoCLgDVoMBNQzYDAY8YEB4CDgDZmMBZw8DFmMBMSHgCtgNBlQw4DAYMMKAuBBwBEzGAiJDwA+wGgyoYcBmMOABA6JDwAswGws4exiwGAtICAEfwG4woIIBh8GAEQYkhYAHYDIWkBYCDoDVYEANAzaDAQ8YkBoCyYDZWMDZw4DFWEB6CCQCdoMBFQw4DAaMMMAjBJIAk7EAlxBIAawGA2oYsBkMeMAApxCIB8zGAs4eBizGAtxCIBawGwyoYMBhMGCEAY4hEAeYjAV4hkAUYDUYUMOAzWDAAwb4hkAEYDYWcPYwYDEW4B0CwYDdYEAFAw6DASMM8A+BQMBkMKCnASaAAAIIIIAAAggggAACCCCAAAIIIIAAAggggAACCCCAAAIIIIAAAggggAACCCCAAAIIIIAAAggggAACCCCAAAIIIIAAAggggAD/LeAvINu3AaL9/k8AAAAASUVORK5CYII=";

export function mediaPoster(poster: LoadedImage | undefined, box: { w: number; h: number }) {
  if (poster && poster.data !== playIcon) return { data: poster.data };

  // pptxgenjs 用 w/h 推算源图比例，目标框尺寸由 sizing 指定。再次导入占位图时也要保留等比缩放。
  return {
    data: playIcon,
    w: 1,
    h: 1,
    sizing: { type: "contain" as const, w: box.w, h: box.h },
  };
}

function mediaExtension(kind: LoadedMedia["kind"], type: string, ref: string, bytes: Uint8Array) {
  if (type === "audio/x-wav" || type === "audio/wave") return "wav";
  if (type === "audio/mp3") return "mp3";
  if (type === "audio/x-m4a") return "m4a";
  const entries = Object.entries(mediaTypes).filter(([, mime]) => mime.startsWith(kind + "/"));
  const byType = entries.find(([, mime]) => mime === type);
  if (byType) return byType[0];
  const suffix = ref.split(/[?#]/)[0].split(".").pop()?.toLowerCase();
  if (entries.some(([ext]) => ext === suffix)) return suffix;
  const header = String.fromCharCode(...bytes.subarray(0, 12));
  if (header.slice(4, 8) === "ftyp") return kind === "audio" ? "m4a" : "mp4";
  if (header.startsWith("OggS")) return kind === "audio" ? "ogg" : "ogv";
  if (kind === "video" && header.startsWith("\x1a\x45\xdf\xa3")) return "webm";
  if (kind === "audio" && header.endsWith("WAVE")) return "wav";
  if (kind === "audio" && (header.startsWith("ID3") || (bytes[0] === 255 && bytes[1] >= 224)))
    return "mp3";
}

export async function loadMedia(
  item: { type: LoadedMedia["kind"]; blob: string; ref: string },
  assets?: AssetRegistry,
): Promise<LoadedMedia | undefined> {
  for (const url of new Set([item.blob, item.ref])) {
    if (!url) continue;
    try {
      let blob = assets?.getBlob(url);
      if (!blob) {
        if (!/^(blob|data):/i.test(url)) continue;
        const response = await fetch(url);
        if (!response.ok) continue;
        blob = await response.blob();
      }
      if (!blob.size) continue;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const ext = mediaExtension(item.type, blob.type.split(";")[0], item.ref || url, bytes);
      if (ext)
        return { kind: item.type, bytes, ext, mime: mediaTypes[ext as keyof typeof mediaTypes] };
    } catch {
      // 原始对象地址可能已释放，继续尝试备用地址。
    }
  }
}
