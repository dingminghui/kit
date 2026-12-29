import type { AssetRegistry } from "../normalize.js";
import { decodeBase64DataUrl, parseImageDimensions } from "./imageSize.js";

export interface LoadedImage {
  data: string;
  width?: number;
  height?: number;
}

const EXT_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  bmp: "image/bmp",
};

function inferMimeFromUrl(url: string) {
  const clean = url.split("?")[0]?.split("#")[0] ?? "";
  const ext = clean.split(".").pop()?.toLowerCase() ?? "";
  return EXT_MIME[ext];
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
    rawMime && /^image\/[\w.+-]+$/i.test(rawMime)
      ? rawMime
      : (inferMimeFromUrl(url) ?? "image/png");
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
