import type { PreviewSource } from "../../types.js";

export function detectFormat(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  if (!bytes.length) throw new Error("文件为空，请选择有内容的表格");
  if ([0xd0, 0xcf, 0x11, 0xe0].every((byte, index) => bytes[index] === byte))
    throw new Error("暂不支持旧版 .xls 文件，请另存为 .xlsx 或 .csv 后再预览");
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4) return "xlsx";
  if (bytes.includes(0)) throw new Error("无法识别文件，请选择 .xlsx 或 .csv 文件");
  return "csv";
}

export async function readExcelSource(
  source: PreviewSource,
  options: RequestInit,
  onProgress: (value: number) => void,
): Promise<ArrayBuffer> {
  if (source instanceof ArrayBuffer) return source;
  if (source instanceof Uint8Array) return new Uint8Array(source).buffer;
  if (typeof source !== "string") return source.arrayBuffer();
  const response = await fetch(source, options).catch((cause) => {
    throw new Error("无法获取表格，请检查网络连接和访问权限", { cause });
  });
  if (!response.ok) throw new Error(`表格请求失败（HTTP ${response.status}）`);
  const total = Number(response.headers.get("Content-Length"));
  if (!response.body || !(total > 0)) return response.arrayBuffer();
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let loaded = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      onProgress(Math.min(1, loaded / total));
    }
  } finally {
    reader.releaseLock();
  }
  return new Blob(chunks).arrayBuffer();
}
