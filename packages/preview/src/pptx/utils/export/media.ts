import type { AssetRegistry } from "../normalize.js";

async function imageData(url: string, assets?: AssetRegistry) {
  if (/^data:image\/[\w.+-]+;base64,/i.test(url)) return url;
  let blob = assets?.getBlob(url);
  if (!blob) {
    if (!url) throw new Error("缺少图片地址");
    const response = await fetch(url);
    if (!response.ok) throw new Error("图片读取失败");
    blob = await response.blob();
  }
  const mime = blob.type.split(";")[0] || "image/png";
  if (!/^image\/[\w.+-]+$/i.test(mime) || !blob.size) throw new Error("图片格式无效");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunks: string[] = [];
  // 每块字节数为 3 的倍数，避免中间产生 base64 填充符。
  for (let i = 0; i < bytes.length; i += 24576)
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
  return "data:" + mime + ";base64," + chunks.join("");
}

export function imageLoader(assets?: AssetRegistry) {
  const cache = new Map<string, Promise<string | undefined>>();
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
