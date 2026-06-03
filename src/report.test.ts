import { test } from "node:test";
import assert from "node:assert/strict";
import { renderHuman, renderJson, summarize, buildMatrix } from "./report.js";
import type { CellResult } from "./types.js";

function cell(testName: string, agent: "claude-code" | "codex", pass: boolean): CellResult {
  return {
    testName,
    agent,
    run: { agent, ran: true, exitCode: pass ? 0 : 1, exitOk: pass, durationMs: 10, workspace: "/tmp/x", stdout: "", stderr: "" },
    assertions: [
      { assertion: { file: "MARKER.txt", equals: "ok" }, pass, detail: pass ? '"MARKER.txt" equals expected' : '"MARKER.txt" content mismatch: expected "ok", got ""' },
    ],
    pass,
  };
}

test("summarize and buildMatrix", () => {
  const cells = [cell("t1", "claude-code", true), cell("t1", "codex", false)];
  assert.deepEqual(summarize(cells), { cells: 2, pass: 1, fail: 1 });
  const m = buildMatrix(cells);
  assert.deepEqual(m.tests, ["t1"]);
  assert.deepEqual(m.agents, ["claude-code", "codex"]);
});

test("renderHuman shows the matrix and failure detail", () => {
  const out = renderHuman([cell("t1", "claude-code", true), cell("t1", "codex", false)]);
  assert.match(out, /claude-code ✓/);
  assert.match(out, /codex ✗/);
  assert.match(out, /content mismatch/);
  assert.match(out, /2 cell\(s\): 1 ✓ pass · 1 ✗ fail/);
});

test("renderHuman: color toggles ANSI, quiet hides failure detail", () => {
  const cells = [cell("t1", "claude-code", true), cell("t1", "codex", false)];
  assert.ok(!renderHuman(cells, { color: false }).includes("\x1b["), "no color => no ANSI");
  assert.ok(renderHuman(cells, { color: true }).includes("\x1b["), "color => ANSI");
  const q = renderHuman(cells, { quiet: true });
  assert.ok(!q.includes("content mismatch"), "quiet hides assertion detail");
  assert.match(q, /codex ✗/);
  assert.match(q, /pass · /); // summary still present
});

test("renderJson is valid and slims stdout", () => {
  const parsed = JSON.parse(renderJson([cell("t1", "codex", false)]));
  assert.equal(parsed.summary.fail, 1);
  assert.equal(parsed.cells[0].agent, "codex");
  assert.equal(parsed.cells[0].assertions[0].pass, false);
});
