import { TextAlign } from "@tiptap/extension-text-align";
import { TextStyleKit } from "@tiptap/extension-text-style";
import type { Editor } from "@tiptap/react";
import { Extension, Mark } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { adjustUnitlessLineHeight, isSafeCssGradient, sanitizeHtml } from "./sanitize.js";

const unitlessNumberPattern = /^\d*\.?\d+$/;

const subscriptMark = Mark.create({
  name: "pptxSubscript",
  excludes: "pptxSuperscript",
  parseHTML: () => [{ tag: "sub" }],
  renderHTML: () => ["sub", 0],
});

const superscriptMark = Mark.create({
  name: "pptxSuperscript",
  excludes: "pptxSubscript",
  parseHTML: () => [{ tag: "sup" }],
  renderHTML: () => ["sup", 0],
});

const inlineTextLayout = Extension.create({
  name: "pptxInlineTextLayout",
  addGlobalAttributes() {
    return [
      {
        types: ["textStyle"],
        attributes: {
          verticalAlign: {
            default: null,
            parseHTML: (node: HTMLElement) => node.style.verticalAlign || null,
            renderHTML: (attrs) =>
              attrs.verticalAlign ? { style: `vertical-align: ${attrs.verticalAlign}` } : {},
          },
          letterSpacing: {
            default: null,
            parseHTML: (node: HTMLElement) => node.style.letterSpacing || null,
            renderHTML: (attrs) =>
              attrs.letterSpacing ? { style: `letter-spacing: ${attrs.letterSpacing}` } : {},
          },
          textShadow: {
            default: null,
            parseHTML: (node: HTMLElement) => node.style.textShadow || null,
            renderHTML: (attrs) =>
              attrs.textShadow ? { style: `text-shadow: ${attrs.textShadow}` } : {},
          },
          textGradient: {
            default: null,
            parseHTML: (node: HTMLElement) => {
              const clip = (
                node.style.backgroundClip || node.style.getPropertyValue("-webkit-background-clip")
              ).trim();
              if (clip !== "text") return null;
              const image = node.style.backgroundImage;
              return isSafeCssGradient(image) ? image : null;
            },
            renderHTML: (attrs) => {
              if (!attrs.textGradient) return {};
              return {
                style: `background-image: ${attrs.textGradient}; background-clip: text; -webkit-background-clip: text; -webkit-text-fill-color: transparent`,
              };
            },
          },
        },
      },
    ];
  },
});

const paragraphLayout = Extension.create({
  name: "pptxParagraphLayout",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph"],
        attributes: {
          layout: {
            default: null,
            parseHTML: (node: HTMLElement) => {
              // 对齐交由 TextAlign 管理，百分比行距由 rawLineHeight 管理，其余段距和缩进原样保留。
              const style = node.style;
              const fields = [
                "margin",
                "margin-left",
                "margin-right",
                "margin-top",
                "margin-bottom",
                "text-indent",
                "padding-left",
                "tab-size",
                "direction",
              ];
              const pairs = fields
                .filter((field) => style.getPropertyValue(field))
                .map((field) => `${field}: ${style.getPropertyValue(field)}`);
              const rawLineHeight = style.getPropertyValue("line-height").trim();
              if (rawLineHeight && !unitlessNumberPattern.test(rawLineHeight)) {
                pairs.push(`line-height: ${rawLineHeight}`);
              }
              return pairs.join("; ") || null;
            },
            renderHTML: (attrs) => (attrs.layout ? { style: attrs.layout } : {}),
          },
          rawLineHeight: {
            default: null,
            parseHTML: (node: HTMLElement) => {
              const preserved = node.getAttribute("data-pptx-lh")?.trim();
              if (preserved && unitlessNumberPattern.test(preserved)) return preserved;
              const value = node.style.getPropertyValue("line-height").trim();
              return unitlessNumberPattern.test(value) ? value : null;
            },
            renderHTML: (attrs) => {
              if (!attrs.rawLineHeight) return {};
              // 编辑态按只读渲染口径补偿百分比行距，同时通过 data-pptx-lh 保留原值供写回时无损还原。
              return {
                "data-pptx-lh": attrs.rawLineHeight,
                style: `line-height: ${adjustUnitlessLineHeight(attrs.rawLineHeight)}`,
              };
            },
          },
        },
      },
    ];
  },
});

export function restoreEditorLineHeight(html: string) {
  if (!html.includes("data-pptx-lh")) return html;
  return html.replace(/<p\b[^>]*\bdata-pptx-lh="([^"]+)"[^>]*>/gi, (tag, raw: string) => {
    const cleaned = tag.replace(/\s*\bdata-pptx-lh="[^"]*"/i, "");
    if (/line-height\s*:/i.test(cleaned)) {
      return cleaned.replace(/line-height\s*:\s*[^;"]+/i, `line-height: ${raw}`);
    }
    return cleaned;
  });
}

export function textOptions(content: string, wrap = true) {
  return {
    extensions: [
      StarterKit.configure({
        heading: false,
        paragraph: { HTMLAttributes: { style: "margin-top:0;margin-bottom:0" } },
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        trailingNode: false,
        bulletList: { HTMLAttributes: { style: "padding-left: 1.5em" } },
        orderedList: { HTMLAttributes: { style: "padding-left: 1.5em" } },
        link: { openOnClick: false, autolink: false },
      }),
      subscriptMark,
      superscriptMark,
      paragraphLayout,
      TextStyleKit,
      inlineTextLayout,
      TextAlign.configure({ types: ["paragraph"] }),
    ],
    content: sanitizeHtml(content, wrap),
    injectCSS: false,
    editorProps: {
      transformPastedHTML: (html: string) => sanitizeHtml(html),
      attributes: {
        style: "min-height:1em;outline:none;white-space:" + (wrap ? "pre-wrap" : "pre"),
        role: "textbox",
        "aria-label": "编辑幻灯片文字",
        "aria-multiline": "true",
      },
    },
  };
}

export function formattedContent(editor: Pick<Editor, "getHTML">) {
  return sanitizeHtml(restoreEditorLineHeight(editor.getHTML()));
}
