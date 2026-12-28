import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseCreateArgs, validateProjectName } from "./prompts.js";

describe("parseCreateArgs", () => {
  it("解析项目名、描述、去重特性和非交互开关", () => {
    const parsed = parseCreateArgs([
      "my-app",
      "-d",
      "演示项目",
      "-f",
      "api,msw,api",
      "--yes",
      "--no-install",
      "--no-git",
    ]);

    assert.deepEqual(parsed, {
      projectName: "my-app",
      description: "演示项目",
      features: ["api", "msw"],
      yes: true,
      install: false,
      gitInit: false,
    });
  });

  it("支持等号写法和 none 特性", () => {
    const parsed = parseCreateArgs(["demo", "--description=测试", "--features=none", "-h"]);

    assert.deepEqual(parsed, {
      projectName: "demo",
      description: "测试",
      features: [],
      help: true,
    });
  });

  it("对未知特性或未知选项抛出错误", () => {
    assert.throws(() => parseCreateArgs(["demo", "-f", "unknown"]), /不支持的可选功能/);
    assert.throws(() => parseCreateArgs(["demo", "--bad-flag"]), /未知选项/);
    assert.throws(() => parseCreateArgs(["demo", "-d"]), /需要提供项目描述/);
  });
});

describe("validateProjectName", () => {
  it("允许小写字母、数字、连字符和下划线", () => {
    assert.equal(validateProjectName("kit-demo_01"), true);
  });

  it("拒绝空名称和非法字符", () => {
    assert.notEqual(validateProjectName(""), true);
    assert.notEqual(validateProjectName("BadName"), true);
    assert.notEqual(validateProjectName("has space"), true);
  });
});
