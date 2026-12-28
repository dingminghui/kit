import type { PreviewAdapter } from "../types.js";
import { ImagePreview } from "./ImagePreview.js";

export { ImagePreview } from "./ImagePreview.js";

export const imageAdapter: PreviewAdapter = {
  id: "image",
  label: "图片",
  extensions: ["png", "jpg", "jpeg", "gif", "webp", "svg"],
  mimeTypes: ["image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml"],
  component: ImagePreview,
};
