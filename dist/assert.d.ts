import type { Assertion, AssertionResult } from "./types.js";
/** Extra context available to assertions (e.g. the agent's captured stdout). */
export interface AssertContext {
    stdout?: string;
}
/** Evaluate one assertion against the post-run workspace (and optional agent stdout). */
export declare function evaluateAssertion(workspace: string, a: Assertion, ctx?: AssertContext): AssertionResult;
