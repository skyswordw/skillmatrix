import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCell, runMatrix } from "./runner.js";
import type { AgentExecutor } from "./runner.js";
import type { TestSpec } from "./types.js";

function makeSpecDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "smx-spec-"));
  mkdirSync(join(dir, "skill", "make-marker"), { recursive: true });
  writeFileSync(join(dir, "skill", "make-marker", "SKILL.md"), "---\nname: make-marker\ndescription: d\n---\nbody");
  return dir;
}

function spec(dir: string, extra: Partial<TestSpec> = {}): TestSpec {
  return {
    name: "marker",
    skill: "skill/make-marker",
    prompt: "make it",
    agents: ["claude-code", "codex"],
    assert: [{ file: "MARKER.txt", equals: "ok" }],
    specPath: join(dir, "t.smtest.json"),
    specDir: dir,
    ...extra,
  };
}

// Fake executor that simulates an agent creating the asserted file in its workspace.
const writingExecutor: AgentExecutor = {
  run(_cmd, _args, cwd) {
    writeFileSync(join(cwd, "MARKER.txt"), "ok\n");
    return { exitCode: 0, stdout: '{"is_error":false}', stderr: "", durationMs: 5 };
  },
};
const idleExecutor: AgentExecutor = {
  run() {
    return { exitCode: 0, stdout: '{"is_error":false}', stderr: "", durationMs: 1 };
  },
};
const failExecutor: AgentExecutor = {
  run() {
    return { exitCode: 1, stdout: "", stderr: "boom", durationMs: 1 };
  },
};

test("runCell: passes when the agent produces the asserted file", () => {
  const dir = makeSpecDir();
  try {
    const c = runCell(spec(dir), "claude-code", writingExecutor);
    assert.equal(c.pass, true);
    assert.equal(c.run.exitOk, true);
    assert.ok(c.assertions.every((a) => a.pass));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("runCell: fails when the file is not produced", () => {
  const dir = makeSpecDir();
  try {
    const c = runCell(spec(dir), "codex", idleExecutor);
    assert.equal(c.pass, false);
    assert.equal(c.assertions[0]!.pass, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("runCell: fails when the agent run errors (nonzero exit)", () => {
  const dir = makeSpecDir();
  try {
    const c = runCell(spec(dir), "claude-code", failExecutor);
    assert.equal(c.run.exitOk, false);
    assert.equal(c.pass, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("runCell: installs the skill at the agent-specific discovery path", () => {
  const dir = makeSpecDir();
  try {
    const cc = runCell(spec(dir), "claude-code", writingExecutor, { keep: true });
    const cx = runCell(spec(dir), "codex", writingExecutor, { keep: true });
    assert.ok(existsSync(join(cc.run.workspace, ".claude", "skills", "make-marker", "SKILL.md")));
    assert.ok(existsSync(join(cx.run.workspace, ".agents", "skills", "make-marker", "SKILL.md")));
    rmSync(cc.run.workspace, { recursive: true, force: true });
    rmSync(cx.run.workspace, { recursive: true, force: true });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("runCell: missing skill dir is reported as a run error", () => {
  const dir = makeSpecDir();
  try {
    const c = runCell(spec(dir, { skill: "skill/does-not-exist" }), "codex", writingExecutor);
    assert.match(c.run.error ?? "", /skill directory not found/);
    assert.equal(c.pass, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("runMatrix: one cell per (test x agent)", () => {
  const dir = makeSpecDir();
  try {
    const cells = runMatrix([spec(dir)], writingExecutor);
    assert.equal(cells.length, 2);
    assert.deepEqual(cells.map((c) => c.agent).sort(), ["claude-code", "codex"]);
    assert.ok(cells.every((c) => c.pass));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("runMatrix: --agent subset narrows cells", () => {
  const dir = makeSpecDir();
  try {
    const cells = runMatrix([spec(dir)], writingExecutor, { agents: ["codex"] });
    assert.equal(cells.length, 1);
    assert.equal(cells[0]!.agent, "codex");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
