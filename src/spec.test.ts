import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSpec } from "./spec.js";

test("parseSpec: valid spec resolves defaults", () => {
  const s = parseSpec(
    { name: "t", skill: "./skill", prompt: "do it", assert: [{ file: "a.txt", equals: "x" }] },
    "/p/x.smtest.json"
  );
  assert.equal(s.name, "t");
  assert.deepEqual(s.agents, ["claude-code", "codex"]);
  assert.equal(s.specDir, "/p");
  assert.equal(s.assert.length, 1);
});

test("parseSpec: agent subset and fixture", () => {
  const s = parseSpec(
    { name: "t", skill: "s", prompt: "p", agents: ["codex"], fixture: "./fx", assert: [{ file: "a", exists: true }] },
    "/p/x.smtest.json"
  );
  assert.deepEqual(s.agents, ["codex"]);
  assert.equal(s.fixture, "./fx");
});

test("parseSpec: validation errors", () => {
  assert.throws(() => parseSpec({ skill: "s", prompt: "p", assert: [{ file: "a", exists: true }] }, "x"), /name/);
  assert.throws(() => parseSpec({ name: "t", skill: "s", prompt: "p", assert: [] }, "x"), /assert/);
  assert.throws(() => parseSpec({ name: "t", skill: "s", prompt: "p", assert: [{ file: "a" }] }, "x"), /needs a matcher/);
  assert.throws(
    () => parseSpec({ name: "t", skill: "s", prompt: "p", agents: ["gemini"], assert: [{ file: "a", exists: true }] }, "x"),
    /unknown agent/
  );
});
