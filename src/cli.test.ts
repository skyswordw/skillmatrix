import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCli, resolveAgents } from "./cli.js";
import type { AgentExecutor } from "./runner.js";

function makeProject(): string {
  const dir = mkdtempSync(join(tmpdir(), "smx-cli-"));
  mkdirSync(join(dir, "skills", "make-marker"), { recursive: true });
  writeFileSync(join(dir, "skills", "make-marker", "SKILL.md"), "---\nname: make-marker\ndescription: d\n---\n");
  writeFileSync(
    join(dir, "marker.smtest.json"),
    JSON.stringify({
      name: "make-marker creates the marker",
      skill: "./skills/make-marker",
      prompt: "make it",
      assert: [{ file: "MARKER.txt", equals: "ok" }],
    })
  );
  return dir;
}

const writing: AgentExecutor = {
  run(_c, _a, cwd) {
    writeFileSync(join(cwd, "MARKER.txt"), "ok\n");
    return { exitCode: 0, stdout: '{"is_error":false}', stderr: "", durationMs: 1 };
  },
};
const idle: AgentExecutor = {
  run() {
    return { exitCode: 0, stdout: '{"is_error":false}', stderr: "", durationMs: 1 };
  },
};

test("resolveAgents: aliases, all, errors", () => {
  assert.deepEqual(resolveAgents(undefined), ["claude-code", "codex"]);
  assert.deepEqual(resolveAgents("all"), ["claude-code", "codex"]);
  assert.deepEqual(resolveAgents("cc,codex"), ["claude-code", "codex"]);
  assert.deepEqual(resolveAgents("codex"), ["codex"]);
  assert.throws(() => resolveAgents("gemini"), /unknown agent/);
});

test("--help and --version", () => {
  assert.equal(runCli(["--help"]).exitCode, 0);
  assert.match(runCli(["--help"]).output, /behavioral cross-agent testing/);
  assert.equal(runCli(["--version"]).output.trim(), "0.1.0");
});

test("runs the matrix and passes with a writing executor", () => {
  const dir = makeProject();
  try {
    const res = runCli([dir, "--json"], { executor: writing });
    const j = JSON.parse(res.output);
    assert.equal(j.summary.cells, 2); // claude-code + codex
    assert.equal(j.summary.fail, 0);
    assert.equal(res.exitCode, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("fails (exit 1) when the agent does nothing", () => {
  const dir = makeProject();
  try {
    assert.equal(runCli([dir], { executor: idle }).exitCode, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("--agent codex runs a single cell", () => {
  const dir = makeProject();
  try {
    const j = JSON.parse(runCli([dir, "--agent", "codex", "--json"], { executor: writing }).output);
    assert.equal(j.summary.cells, 1);
    assert.equal(j.cells[0].agent, "codex");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("--quiet hides failure detail", () => {
  const dir = makeProject();
  try {
    const out = runCli([dir, "--quiet"], { executor: idle }).output;
    assert.ok(!out.includes("expected file"), "quiet hides assertion detail");
    assert.match(out, /make-marker creates the marker/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("no specs exits 2; unknown agent exits 2", () => {
  const empty = mkdtempSync(join(tmpdir(), "smx-empty-"));
  const dir = makeProject();
  try {
    assert.equal(runCli([empty], { executor: idle }).exitCode, 2);
    assert.equal(runCli([dir, "--agent", "gemini"], { executor: writing }).exitCode, 2);
  } finally {
    rmSync(empty, { recursive: true, force: true });
    rmSync(dir, { recursive: true, force: true });
  }
});
