import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { parseAddArgs } from "./args.js";
import { runAdd } from "./index.js";

async function createTempProject(pkgJson?: Record<string, unknown>): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "kit-add-test-"));
  if (pkgJson) {
    await writeFile(
      path.join(dir, "package.json"),
      `${JSON.stringify(pkgJson, null, 2)}\n`,
      "utf-8",
    );
  }
  return dir;
}

test("parseAddArgs 解析模块、选项与去重", () => {
  const parsed = parseAddArgs(
    ["pptx", "pdf", "pptx", "--dir", "src/custom", "--overwrite", "--no-install"],
    "/tmp/project",
  );

  assert.deepEqual(parsed.modules, ["pptx", "pdf"]);
  assert.equal(parsed.all, false);
  assert.equal(parsed.dir, "src/custom");
  assert.equal(parsed.cwd, "/tmp/project");
  assert.equal(parsed.overwrite, true);
  assert.equal(parsed.install, false);
  assert.equal(parsed.skipDeps, false);
  assert.equal(parsed.help, false);
});

test("parseAddArgs 遇到未知选项或缺少参数时抛出错误", () => {
  assert.throws(() => parseAddArgs(["--unknown"], "/tmp/project"), /未知选项/);
  assert.throws(() => parseAddArgs(["pptx", "--dir"], "/tmp/project"), /缺少路径参数/);
});

test("runAdd 复制 pptx 源码到 src/libs/pptx 并合并依赖", async () => {
  const projectDir = await createTempProject({
    name: "demo-app",
    private: true,
    dependencies: {
      react: "^19.0.0",
      zustand: "^5.0.0",
    },
    devDependencies: {
      typescript: "^5.9.0",
    },
  });

  try {
    await runAdd(["pptx", "--no-install"], projectDir);

    assert.equal(existsSync(path.join(projectDir, "src/libs/pptx/index.ts")), true);
    assert.equal(
      existsSync(path.join(projectDir, "src/libs/pptx/components/PptxViewer.tsx")),
      true,
    );

    const pkg = JSON.parse(await readFile(path.join(projectDir, "package.json"), "utf-8")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };

    // 不应引入 @kit/pptx 自身，且保留宿主已有的 zustand 版本
    assert.equal("@kit/pptx" in pkg.dependencies, false);
    assert.equal(pkg.dependencies.zustand, "^5.0.0");
    assert.equal(typeof pkg.dependencies.pptxgenjs, "string");
    assert.equal(typeof pkg.dependencies.katex, "string");
    assert.equal(typeof pkg.devDependencies["@types/katex"], "string");
    assert.equal("@types/react" in pkg.devDependencies, false);
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("runAdd --all 复制全部四个模块源码并合并依赖", async () => {
  const projectDir = await createTempProject({
    name: "demo-all",
    private: true,
    dependencies: {},
  });

  try {
    await runAdd(["--all", "--no-install"], projectDir);

    for (const name of ["pdf", "docx", "excel", "pptx"]) {
      assert.equal(existsSync(path.join(projectDir, "src/libs", name, "index.ts")), true);
    }

    const pkg = JSON.parse(await readFile(path.join(projectDir, "package.json"), "utf-8")) as {
      dependencies: Record<string, string>;
    };
    assert.equal(typeof pkg.dependencies["react-pdf"], "string");
    assert.equal(typeof pkg.dependencies["docx-preview"], "string");
    assert.equal(typeof pkg.dependencies.exceljs, "string");
    assert.equal(typeof pkg.dependencies.pptxgenjs, "string");
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("runAdd 目录冲突时默认拒绝，携带 --overwrite 时清理旧文件后覆盖", async () => {
  const projectDir = await createTempProject({
    name: "demo-conflict",
    private: true,
    dependencies: {},
  });

  try {
    await runAdd(["docx", "--no-install"], projectDir);
    const staleFile = path.join(projectDir, "src/libs/docx/stale.ts");
    await writeFile(staleFile, "export const stale = true;\n", "utf-8");

    await assert.rejects(() => runAdd(["docx", "--no-install"], projectDir), /已存在且非空/);
    assert.equal(existsSync(staleFile), true);

    await runAdd(["docx", "--overwrite", "--no-install"], projectDir);
    assert.equal(existsSync(staleFile), false);
    assert.equal(existsSync(path.join(projectDir, "src/libs/docx/index.ts")), true);
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("runAdd 在无 package.json 时前置失败且不残留文件，--skip-deps 时允许仅复制源码", async () => {
  const projectDir = await createTempProject();

  try {
    await assert.rejects(() => runAdd(["pdf"], projectDir), /未找到 package\.json/);
    assert.equal(existsSync(path.join(projectDir, "src/libs/pdf")), false);

    await runAdd(["pdf", "--skip-deps"], projectDir);
    assert.equal(existsSync(path.join(projectDir, "src/libs/pdf/index.ts")), true);
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("runAdd 遇到不支持的模块名时报错", async () => {
  const projectDir = await createTempProject({ name: "demo-invalid" });

  try {
    await assert.rejects(() => runAdd(["unknown", "--no-install"], projectDir), /不支持的模块/);
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});
