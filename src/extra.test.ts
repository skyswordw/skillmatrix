import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluateAssertion } from "./assert.js";
import { parseSpec } from "./spec.js";
import { runCell } from "./runner.js";
import type { AgentExecutor } from "./runner.js";
import type { TestSpec } from "./types.js";

test("json assertion: deep path match / mismatch / not-json", () => {
  const ws = mkdtempSync(join(tmpdir(), "smx-json-"));
  try {
    writeFileSync(join(ws, "out.json"), JSON.stringify({ status: "ok", items: [{ id: 1 }, { id: 2 }] }));
    assert.equal(evaluateAssertion(ws, { file: "out.json", json: { path: "status", equals: "ok" } }).pass, true);
    assert.equal(evaluateAssertion(ws, { file: "out.json", json: { path: "items.1.id", equals: 2 } }).pass, true);
    assert.equal(evaluateAssertion(ws, { file: "out.json", json: { path: "status", equals: "bad" } }).pass, false);
    assert.equal(evaluateAssertion(ws, { file: "out.json", json: { path: "missing.key", equals: 1 } }).pass, false);
    writeFileSync(join(ws, "bad.json"), "not json");
    assert.equal(evaluateAssertion(ws, { file: "bad.json", json: { path: "x", equals: 1 } }).pass, false);
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test("parseSpec: json matcher and inline files validate", () => {
  const s = parseSpec(
    {
      name: "t",
      skill: "s",
      prompt: "p",
      files: { "input.txt": "hello" },
      assert: [{ file: "out.json", json: { path: "a.b", equals: 3 } }],
    },
    "/p/x.smtest.json"
  );
  assert.deepEqual(s.files, { "input.txt": "hello" });
  assert.deepEqual(s.assert[0]!.json, { path: "a.b", equals: 3 });
});

test("parseSpec: bad json matcher / bad files throw", () => {
  assert.throws(
    () => parseSpec({ name: "t", skill: "s", prompt: "p", assert: [{ file: "o", json: { equals: 1 } }] }, "x"),
    /json must be/
  );
  assert.throws(
    () => parseSpec({ name: "t", skill: "s", prompt: "p", files: ["x"], assert: [{ file: "o", exists: true }] }, "x"),
    /files.*must be an object/
  );
});

test("runCell: inline files are written into the workspace before the run", () => {
  const dir = mkdtempSync(join(tmpdir(), "smx-files-"));
  try {
    mkdirSync(join(dir, "skill", "mk"), { recursive: true });
    writeFileSync(join(dir, "skill", "mk", "SKILL.md"), "---\nname: mk\ndescription: d\n---");
    const spec: TestSpec = {
      name: "seeds",
      skill: "skill/mk",
      prompt: "p",
      agents: ["claude-code"],
      files: { "data/input.txt": "seeded" },
      assert: [{ file: "data/input.txt", equals: "seeded" }],
      specPath: join(dir, "t.smtest.json"),
      specDir: dir,
    };
    const exec: AgentExecutor = {
      run(_c, _a, cwd) {
        const seeded = existsSync(join(cwd, "data", "input.txt"));
        return { exitCode: seeded ? 0 : 1, stdout: '{"is_error":false}', stderr: "", durationMs: 1 };
      },
    };
    const c = runCell(spec, "claude-code", exec);
    assert.equal(c.run.exitOk, true); // executor saw the seeded file in its cwd
    assert.equal(c.pass, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
