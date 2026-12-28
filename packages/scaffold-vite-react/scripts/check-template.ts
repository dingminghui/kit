import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { generateProject } from "../src/generator.js";

const features = process.argv.slice(2);
const originalDirectory = process.cwd();
const directory = await mkdtemp(path.join(tmpdir(), "kit-scaffold-"));
const projectName = "template-check";
const description = "Scaffold verification";
const projectDirectory = path.join(directory, projectName);

function runPnpm(...args: string[]): void {
  const result = spawnSync("pnpm", args, { cwd: projectDirectory, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`pnpm ${args.join(" ")} failed (${result.signal ?? result.status})`);
  }
}

try {
  process.chdir(directory);
  await generateProject({ projectName, description, features });

  await access(path.join(projectDirectory, ".editorconfig"));
  const agents = await readFile(path.join(projectDirectory, "AGENTS.md"), "utf8");
  assert.ok(agents.includes(projectName) && agents.includes(description), "AGENTS.md 渲染不完整");
  const gitignore = await readFile(path.join(projectDirectory, ".gitignore"), "utf8");
  const entries = gitignore.split(/\r?\n/);
  for (const entry of ["AGENTS.md", "CLAUDE.md", ".cursor/", ".cursorrules", ".codex/"]) {
    assert.ok(entries.includes(entry), `.gitignore 缺少 ${entry}`);
  }

  if (features.includes("msw")) {
    await access(path.join(projectDirectory, "public", "mockServiceWorker.js"));
  }

  if (features.includes("playwright")) {
    const installOptions = process.env.GITHUB_ACTIONS === "true" ? ["--with-deps"] : [];
    runPnpm("exec", "playwright", "install", "--only-shell", ...installOptions, "chromium");
  }

  runPnpm("run", "validate");
  runPnpm("run", "build");
} finally {
  process.chdir(originalDirectory);
  await rm(directory, { recursive: true, force: true });
}
