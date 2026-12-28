import type { PreviewAdapter, PreviewSource } from "../types.js";

/** 从远程 URL 或路径字符串中提取文件名（自动忽略查询参数与哈希） */
function extractFileNameFromSource(source?: PreviewSource): string | undefined {
  if (source instanceof File && source.name) {
    return source.name;
  }
  if (typeof source !== "string" || /^(blob|data):/i.test(source)) {
    return undefined;
  }
  try {
    const pathname = new URL(source, "http://localhost").pathname;
    const rawName = pathname.split("/").pop();
    return rawName ? decodeURIComponent(rawName) : undefined;
  } catch {
    const cleanPath = source.split(/[?#]/)[0];
    return cleanPath?.split("/").pop() || undefined;
  }
}

/** 从文件名中提取小写扩展名（不含点号） */
function extractExtension(name?: string): string | undefined {
  if (!name || !name.includes(".")) {
    return undefined;
  }
  const ext = name.split(".").pop()?.trim().toLowerCase();
  return ext || undefined;
}

/**
 * 根据显式指定 ID、文件名/URL 扩展名或 MIME 类型匹配已注册的预览适配器。
 * 优先级：activeAdapterId > 扩展名匹配 > MIME 类型匹配 > 空源时回退首个适配器。
 */
export function resolveAdapter(
  adapters: readonly PreviewAdapter[],
  options: {
    source?: PreviewSource;
    fileName?: string;
    mimeType?: string;
    activeAdapterId?: string;
  },
): PreviewAdapter | undefined {
  if (options.activeAdapterId) {
    return adapters.find((adapter) => adapter.id === options.activeAdapterId);
  }

  const name = options.fileName ?? extractFileNameFromSource(options.source);
  const ext = extractExtension(name);
  if (ext) {
    const byExt = adapters.find((adapter) => adapter.extensions.includes(ext));
    if (byExt) return byExt;
  }

  const mime =
    options.mimeType ??
    (options.source instanceof Blob && options.source.type ? options.source.type : undefined);
  if (mime) {
    const normalizedMime = mime.split(";")[0]?.trim().toLowerCase();
    if (normalizedMime) {
      const byMime = adapters.find((adapter) =>
        adapter.mimeTypes?.some((item) => item.toLowerCase() === normalizedMime),
      );
      if (byMime) return byMime;
    }
  }

  if (!options.source && !name) {
    return adapters[0];
  }

  return undefined;
}
