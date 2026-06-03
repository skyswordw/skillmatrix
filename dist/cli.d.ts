#!/usr/bin/env node
import type { AgentId } from "./types.js";
import type { AgentExecutor } from "./runner.js";
export interface CliResult {
    output: string;
    exitCode: number;
}
export declare function resolveAgents(raw: string | undefined): AgentId[];
export declare function runCli(argv: string[], deps?: {
    executor?: AgentExecutor;
    color?: boolean;
}): CliResult;
