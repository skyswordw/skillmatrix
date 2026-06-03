import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Assertion, AssertionResult } from "./types.js";

function mk(assertion: Assertion, pass: boolean, detail: string): AssertionResult {
  return { assertion, pass, detail };
}

/** Evaluate one assertion against the post-run workspace directory. Deterministic, FS-only. */
export function evaluateAssertion(workspace: string, a: Assertion): AssertionResult {
  const full = join(workspace, a.file);
  const present = existsSync(full) && statSync(full).isFile();

  if (a.exists === false) {
    return mk(a, !present, present ? `expected "${a.file}" to be absent, but it exists` : `"${a.file}" is absent (ok)`);
  }
  if (!present) {
    return mk(a, false, `expected file "${a.file}" to exist, but it does not`);
  }
  if (a.equals === undefined && a.contains === undefined && a.matches === undefined) {
    // exists: true (or implied) and the file is present
    return mk(a, true, `"${a.file}" exists`);
  }

  const content = readFileSync(full, "utf8");
  if (a.equals !== undefined) {
    const pass = content.trim() === a.equals.trim();
    return mk(
      a,
      pass,
      pass
        ? `"${a.file}" equals expected`
        : `"${a.file}" content mismatch: expected ${JSON.stringify(a.equals.trim())}, got ${JSON.stringify(content.trim().slice(0, 120))}`
    );
  }
  if (a.contains !== undefined) {
    const pass = content.includes(a.contains);
    return mk(a, pass, pass ? `"${a.file}" contains expected substring` : `"${a.file}" does not contain ${JSON.stringify(a.contains)}`);
  }
  // a.matches !== undefined
  let re: RegExp;
  try {
    re = new RegExp(a.matches as string);
  } catch {
    return mk(a, false, `invalid regex ${JSON.stringify(a.matches)}`);
  }
  const pass = re.test(content);
  return mk(a, pass, pass ? `"${a.file}" matches /${a.matches}/` : `"${a.file}" does not match /${a.matches}/`);
}
