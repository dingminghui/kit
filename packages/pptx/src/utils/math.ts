import { DOMParser } from "@xmldom/xmldom";
import type katex from "katex";

const commands: Record<string, string> = {
  "∫": "int",
  "∬": "iint",
  "∭": "iiint",
  "∮": "oint",
  "∑": "sum",
  "∏": "prod",
  "±": "pm",
  "∓": "mp",
  "×": "times",
  "÷": "div",
  "·": "cdot",
  "∞": "infty",
  "≤": "le",
  "≥": "ge",
  "≠": "ne",
  "≈": "approx",
  "≡": "equiv",
  "→": "to",
  "←": "leftarrow",
  "↔": "leftrightarrow",
  "⇒": "Rightarrow",
  "⇔": "Leftrightarrow",
  "∂": "partial",
  "∇": "nabla",
  "∈": "in",
  "∉": "notin",
  "⊂": "subset",
  "⊆": "subseteq",
  "∪": "cup",
  "∩": "cap",
  "∀": "forall",
  "∃": "exists",
  α: "alpha",
  β: "beta",
  γ: "gamma",
  δ: "delta",
  ε: "varepsilon",
  ϵ: "epsilon",
  ζ: "zeta",
  η: "eta",
  θ: "theta",
  ϑ: "vartheta",
  ι: "iota",
  κ: "kappa",
  λ: "lambda",
  μ: "mu",
  ν: "nu",
  ξ: "xi",
  ο: "omicron",
  π: "pi",
  ρ: "rho",
  ς: "varsigma",
  σ: "sigma",
  τ: "tau",
  υ: "upsilon",
  φ: "varphi",
  ϕ: "phi",
  χ: "chi",
  ψ: "psi",
  ω: "omega",
  Γ: "Gamma",
  Δ: "Delta",
  Θ: "Theta",
  Λ: "Lambda",
  Ξ: "Xi",
  Π: "Pi",
  Σ: "Sigma",
  Υ: "Upsilon",
  Φ: "Phi",
  Ψ: "Psi",
  Ω: "Omega",
};

export function normalizeMathLatex(latex: string): string {
  return latex.replace(/\P{ASCII}/gu, (symbol, index) => {
    if (symbol === "−") return "-";
    const command = commands[symbol];
    if (!command) return symbol;
    const separator = /[a-zA-Z]/.test(latex.charAt(index + 1)) ? " " : "";
    return "\\" + command + separator;
  });
}

interface MathStyle {
  fontSize?: number;
  color?: string;
  textAlign: "left" | "center" | "right";
}

const drawingNs = "http://schemas.openxmlformats.org/drawingml/2006/main";

export function extractMathStyle(rawOoxml?: string): MathStyle {
  const style: MathStyle = { textAlign: "center" };
  if (!rawOoxml) return style;
  try {
    const parser = new DOMParser({
      xmlns: {
        a: drawingNs,
        p: "http://schemas.openxmlformats.org/presentationml/2006/main",
        m: "http://schemas.openxmlformats.org/officeDocument/2006/math",
      },
      onError(level) {
        if (level === "fatalError") throw new Error("公式样式解析失败");
      },
    });
    const doc = parser.parseFromString("<root>" + rawOoxml + "</root>", "application/xml");
    const paragraph = doc.getElementsByTagNameNS(drawingNs, "pPr")[0];
    const align = paragraph?.getAttribute("algn");
    if (align === "l") style.textAlign = "left";
    if (align === "r") style.textAlign = "right";
    for (const run of Array.from(doc.getElementsByTagNameNS(drawingNs, "rPr"))) {
      const size = Number(run.getAttribute("sz"));
      if (Number.isFinite(size) && size > 0) style.fontSize ??= size / 100;
      const fill = run.getElementsByTagNameNS(drawingNs, "solidFill")[0];
      const color = fill?.getElementsByTagNameNS(drawingNs, "srgbClr")[0]?.getAttribute("val");
      if (color && /^[0-9a-f]{6}$/i.test(color)) style.color ??= "#" + color;
      if (style.fontSize && style.color) break;
    }
  } catch {
    // 受损的 OOXML 仍可使用幻灯片默认样式显示公式。
  }
  return style;
}

type Katex = typeof katex;
let katexPromise: Promise<Katex> | undefined;

export function loadKatex() {
  katexPromise ??= Promise.all([
    import("katex"),
    typeof document !== "undefined" && import("katex/dist/katex.min.css"),
  ])
    .then(([module]) => module.default)
    .catch((error) => {
      katexPromise = undefined;
      throw error;
    });
  return katexPromise;
}

export function renderMathToHtml(engine: Katex, latex: string): string | null {
  try {
    return engine.renderToString(normalizeMathLatex(latex), {
      displayMode: true,
      throwOnError: true,
      output: "html",
      strict: "ignore",
      trust: false,
    });
  } catch {
    return null;
  }
}
