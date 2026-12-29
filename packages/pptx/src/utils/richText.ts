import { TextAlign } from "@tiptap/extension-text-align";
import { TextStyleKit } from "@tiptap/extension-text-style";
import type { Editor } from "@tiptap/react";
import { Extension } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { sanitizeHtml } from "./sanitize.js";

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
              // 对齐交由 TextAlign 管理，保留导入文稿已有的段距和缩进。
              const style = node.style;
              const fields = [
                "margin",
                "margin-left",
                "margin-right",
                "margin-top",
                "margin-bottom",
                "text-indent",
                "padding-left",
                "line-height",
                "tab-size",
                "direction",
              ];
              return (
                fields
                  .filter((field) => style.getPropertyValue(field))
                  .map((field) => field + ": " + style.getPropertyValue(field))
                  .join("; ") || null
              );
            },
            renderHTML: (attrs) => (attrs.layout ? { style: attrs.layout } : {}),
          },
        },
      },
    ];
  },
});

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
      paragraphLayout,
      TextStyleKit,
      TextAlign.configure({ types: ["paragraph"] }),
    ],
    content: sanitizeHtml(content),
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
  return sanitizeHtml(editor.getHTML());
}
