import type { AgentId, CellResult, TestSpec } from "./types.js";
export interface ExecOutcome {
    exitCode: number;
    stdout: string;
    stderr: string;
    durationMs: number;
    error?: string;
}
/** Pluggable agent runner. Real impl shells out; tests inject a fake. */
export interface AgentExecutor {
    run(cmd: string, args: string[], cwd: string, timeoutMs: number): ExecOutcome;
}
export interface RunOptions {
    workDir?: string;
    keep?: boolean;
    timeoutMs?: number;
    agents?: AgentId[];
}
/** Run one (test x agent) cell: build an isolated workspace, install the skill, run the agent, assert. */
export declare function runCell(test: TestSpec, agent: AgentId, executor: AgentExecutor, opts?: RunOptions): CellResult;
/** Run every (test x agent) combination. */
export declare function runMatrix(tests: TestSpec[], executor: AgentExecutor, opts?: RunOptions): CellResult[];
