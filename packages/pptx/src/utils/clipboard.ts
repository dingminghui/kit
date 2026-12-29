import type { EditableElement, PptxElement, PptxSize } from "../types.js";
import { createTextBox } from "./insert.js";
import { extractPlainText, sanitizeHtml } from "./sanitize.js";

export const PPTX_CLIPBOARD_MIME = "application/x-kit-pptx";

interface ClipboardPayload {
  version: 1;
  elements: EditableElement[];
}

export function serializeClipboardElements(elements: EditableElement[]): {
  json: string;
  plainText: string;
} {
  const payload: ClipboardPayload = { version: 1, elements };
  const plainText = elements
    .map((item) => {
      if (item.type === "text" || item.type === "shape") return extractPlainText(item.content);
      return "";
    })
    .filter(Boolean)
    .join("\n");
  return { json: JSON.stringify(payload), plainText };
}

export function parseClipboardElements(raw: string): PptxElement[] | null {
  try {
    const parsed = JSON.parse(raw) as Partial<ClipboardPayload>;
    if (parsed?.version !== 1 || !Array.isArray(parsed.elements) || !parsed.elements.length) {
      return null;
    }
    return parsed.elements.map((item) => ({
      ...item,
      left: item.left + 16,
      top: item.top + 16,
    }));
  } catch {
    return null;
  }
}

export function createTextElementFromClipboard(
  size: PptxSize,
  plainText: string,
  html?: string,
): PptxElement | null {
  const box = createTextBox(size);
  if (html && html.trim()) {
    const cleaned = sanitizeHtml(html);
    if (extractPlainText(cleaned)) {
      return { ...box, content: cleaned };
    }
  }
  const text = plainText.trim();
  if (!text) return null;
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .split(/\r?\n/)
    .map((line) => `<p><span style="font-size: 18px">${line || "<br>"}</span></p>`)
    .join("");
  return { ...box, content: escaped };
}
