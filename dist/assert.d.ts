import type { Assertion, AssertionResult } from "./types.js";
/** Evaluate one assertion against the post-run workspace directory. Deterministic, FS-only. */
export declare function evaluateAssertion(workspace: string, a: Assertion): AssertionResult;
