import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluateAssertion } from "./assert.js";
import { parseSpec } from "./spec.js";

const ws = (): string => mkdtempSync(join(tmpdir(), "smx-h-"));

test("SECURITY: path traversal is blocked at evaluation and at parse", () => {
  const dir = ws();
  try {
    const r = evaluateAssertion(dir, { file: "../../../etc/passwd", equals: "root" });
    assert.equal(r.pass, false);
    assert.match(r.detail, /escapes the workspace/);
    assert.equal(evaluateAssertion(dir, { file: "/etc/passwd", exists: true }).pass, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.throws(() => parseSpec({ name: "t", skill: "s", prompt: "p", assert: [{ file: "../x", equals: "y" }] }, "x"), /workspace-relative/);
  assert.throws(() => parseSpec({ name: "t", skill: "s", prompt: "p", assert: [{ file: "/abs", exists: true }] }, "x"), /workspace-relative/);
});

test("CRLF is normalized for equals/contains", () => {
  const dir = ws();
  try {
    writeFileSync(join(dir, "out.txt"), "line1\r\nline2\r\n");
    assert.equal(evaluateAssertion(dir, { file: "out.txt", equals: "line1\nline2" }).pass, true);
    assert.equal(evaluateAssertion(dir, { file: "out.txt", contains: "line1\nline2" }).pass, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("trace: checks single-object and JSONL agent stdout", () => {
  const dir = ws();
  try {
    const obj = JSON.stringify({ is_error: false, tools: ["Write"] });
    assert.equal(evaluateAssertion(dir, { trace: { path: "is_error", equals: false } }, { stdout: obj }).pass, true);
    assert.equal(evaluateAssertion(dir, { trace: { path: "tools.0", equals: "Write" } }, { stdout: obj }).pass, true);
    assert.equal(evaluateAssertion(dir, { trace: { path: "tools", contains: "Write" } }, { stdout: obj }).pass, true);
    const jsonl = '{"type":"thread.started"}\n{"type":"item.completed"}';
    assert.equal(evaluateAssertion(dir, { trace: { path: "1.type", equals: "item.completed" } }, { stdout: jsonl }).pass, true);
    assert.equal(evaluateAssertion(dir, { trace: { path: "is_error", equals: false } }, { stdout: "" }).pass, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("directory and glob assertions", () => {
  const dir = ws();
  try {
    mkdirSync(join(dir, "data"), { recursive: true });
    writeFileSync(join(dir, "data", "a.json"), "{}");
    writeFileSync(join(dir, "data", "b.json"), "{}");
    assert.equal(evaluateAssertion(dir, { file: "data", directory: true }).pass, true);
    assert.equal(evaluateAssertion(dir, { file: "data/a.json", directory: true }).pass, false);
    assert.equal(evaluateAssertion(dir, { glob: "data/*.json", count: 2 }).pass, true);
    assert.equal(evaluateAssertion(dir, { glob: "data/*.json", count: 3 }).pass, false);
    assert.equal(evaluateAssertion(dir, { glob: "data/*.json" }).pass, true);
    assert.equal(evaluateAssertion(dir, { glob: "../*" }).pass, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
