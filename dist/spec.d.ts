import type { TestSpec } from "./types.js";
export declare function parseSpec(raw: unknown, specPath: string): TestSpec;
export declare function loadSpec(specPath: string): TestSpec;
/** Resolve a path into the list of *.smtest.json spec files to run. */
export declare function discoverSpecs(root: string): string[];
