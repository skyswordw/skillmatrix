import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluateAssertion } from "./assert.js";

test("evaluateAssertion: exists / equals / contains / matches / absent", () => {
  const ws = mkdtempSync(join(tmpdir(), "smx-assert-"));
  try {
    writeFileSync(join(ws, "MARKER.txt"), "skillmatrix-marker-ok\n");

    assert.equal(evaluateAssertion(ws, { file: "MARKER.txt", exists: true }).pass, true);
    assert.equal(evaluateAssertion(ws, { file: "MARKER.txt", equals: "skillmatrix-marker-ok" }).pass, true); // trims newline
    assert.equal(evaluateAssertion(ws, { file: "MARKER.txt", equals: "nope" }).pass, false);
    assert.equal(evaluateAssertion(ws, { file: "MARKER.txt", contains: "marker" }).pass, true);
    assert.equal(evaluateAssertion(ws, { file: "MARKER.txt", matches: "^skill.*ok\\s*$" }).pass, true); // \s* tolerates trailing newline
    assert.equal(evaluateAssertion(ws, { file: "MARKER.txt", matches: "[" }).pass, false); // invalid regex -> fail, no throw

    assert.equal(evaluateAssertion(ws, { file: "absent.txt", exists: false }).pass, true);
    assert.equal(evaluateAssertion(ws, { file: "absent.txt", exists: true }).pass, false);
    assert.equal(evaluateAssertion(ws, { file: "absent.txt", equals: "x" }).pass, false);
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});
