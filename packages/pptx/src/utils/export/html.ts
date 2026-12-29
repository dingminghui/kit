interface Visitor {
  open(tag: string, style: string, href?: string, align?: string, rawLineHeight?: string): void;
  text(value: string): void;
  close(tag: string): void;
}

const ignored = new Set(["script", "style", "iframe", "object", "template", "svg"]);
const entities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
};

function decode(text: string) {
  return text.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, (raw, key: string) => {
    if (!key.startsWith("#")) return entities[key] ?? raw;
    const code = Number(key.slice(1).replace(/^x/i, "0x"));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "\ufffd";
  });
}

// Node 只读取文字和排版属性，不执行标签或加载外部资源。
function visitTokens(html: string, visitor: Visitor) {
  let skip = "";
  for (const [token] of html.matchAll(/<!--[\s\S]*?-->|<\/?[a-z][^>]*>|[^<]+|</gi)) {
    if (token.startsWith("<!--")) continue;
    const match = /^<(\/?)([\w-]+)/.exec(token);
    if (!match) {
      if (!skip) visitor.text(decode(token));
      continue;
    }
    const tag = match[2].toLowerCase();
    if (skip) {
      if (match[1] && tag === skip) skip = "";
      continue;
    }
    if (match[1]) visitor.close(tag);
    else if (ignored.has(tag)) skip = tag;
    else if (!["img", "input", "meta", "link", "hr"].includes(tag)) {
      const attrs = new Map<string, string>();
      for (const [, name, a, b, c] of token.matchAll(
        /\s+([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g,
      ))
        attrs.set(name.toLowerCase(), decode(a ?? b ?? c));
      visitor.open(
        tag,
        attrs.get("style") ?? "",
        attrs.get("href"),
        attrs.get("align"),
        attrs.get("data-pptx-lh"),
      );
      if (tag !== "br" && token.endsWith("/>")) visitor.close(tag);
    }
  }
}

export function visitHtml(html: string, visitor: Visitor) {
  if (typeof DOMParser === "undefined") return visitTokens(html, visitor);
  const doc = new DOMParser().parseFromString("<template></template>", "text/html");
  const template = doc.querySelector("template")!;
  template.innerHTML = html;
  function visit(node: Node) {
    if (node.nodeType === 3) visitor.text(node.textContent ?? "");
    if (node.nodeType !== 1) return;
    const element = node as Element;
    const tag = element.localName;
    if (ignored.has(tag)) return;
    visitor.open(
      tag,
      element.getAttribute("style") ?? "",
      element.getAttribute("href") ?? undefined,
      element.getAttribute("align") ?? undefined,
      element.getAttribute("data-pptx-lh") ?? undefined,
    );
    element.childNodes.forEach(visit);
    if (tag !== "br") visitor.close(tag);
  }
  template.content.childNodes.forEach(visit);
}
