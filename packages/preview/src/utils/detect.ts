import type { PreviewAdapter, PreviewSource } from "../types.js";

/**
 * 根据文件名 / 扩展名匹配已注册的预览适配器（占位实现）
 */
export function resolveAdapter(
  adapters: readonly PreviewAdapter[],
  options: { source?: PreviewSource; fileName?: string; activeAdapterId?: string },
): PreviewAdapter | undefined {
  if (options.activeAdapterId) {
    return adapters.find((adapter) => adapter.id === options.activeAdapterId);
  }

  const name =
    options.fileName ?? (options.source instanceof File ? options.source.name : undefined);
  if (!name) {
    return adapters[0];
  }

  const ext = name.split(".").pop()?.toLowerCase();
  if (!ext) {
    return undefined;
  }

  return adapters.find((adapter) => adapter.extensions.includes(ext));
}
