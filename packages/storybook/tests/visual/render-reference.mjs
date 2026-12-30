import { execFileSync } from "node:child_process";
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const samplesDir = path.resolve(currentDir, "../../public/samples/pptx");
const outputRoot = path.resolve(currentDir, ".reference");

const samples = ["kit-pptx-feature-showcase.pptx", "pg-3b1c70f630974227.pptx"];
for (const sample of process.argv.length > 2 ? process.argv.slice(2) : samples)
  renderReference(sample);

function renderReference(sampleName) {
  const inputPath = path.isAbsolute(sampleName) ? sampleName : path.join(samplesDir, sampleName);

  if (!fs.existsSync(inputPath)) {
    console.error(`未找到样例文件：${inputPath}`);
    process.exit(1);
  }

  const stem = path.basename(inputPath, path.extname(inputPath));
  const outDir = path.join(outputRoot, stem);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  try {
    execFileSync("soffice", ["--headless", "--convert-to", "pdf", "--outdir", outDir, inputPath], {
      stdio: "inherit",
    });
  } catch {
    console.error("执行 soffice 失败，请先安装 LibreOffice 并确保 soffice 在 PATH 中。");
    process.exit(1);
  }

  const pdfPath = path.join(outDir, `${stem}.pdf`);
  if (!fs.existsSync(pdfPath)) {
    console.error(`未生成预期 PDF：${pdfPath}`);
    process.exit(1);
  }

  try {
    execFileSync("pdftoppm", ["-png", "-r", "150", pdfPath, path.join(outDir, "page")], {
      stdio: "inherit",
    });
  } catch {
    console.error("执行 pdftoppm 失败，请先安装 poppler（macOS: brew install poppler）。");
    process.exit(1);
  }

  const pages = fs
    .readdirSync(outDir)
    .filter((name) => name.endsWith(".png"))
    .sort();
  console.log(`已生成 ${pages.length} 页参考图：${outDir}`);
  for (const file of pages) console.log(`  - ${path.join(outDir, file)}`);
}
