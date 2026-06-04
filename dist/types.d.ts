export type AgentId = "claude-code" | "codex";
export declare const ALL_AGENTS: readonly AgentId[];
/** A single deterministic assertion against the post-run workspace. Exactly one matcher. */
export interface Assertion {
    /** Workspace-relative path. Must not be absolute or escape the workspace. */
    file?: string;
    exists?: boolean;
    equals?: string;
    contains?: string;
    matches?: string;
    /** Assert that the file parses as JSON and the value at `path` deep-equals `equals`. */
    json?: {
        path: string;
        equals: unknown;
    };
    /** Assert that `file` is a directory. */
    directory?: boolean;
    /** Assert files match a glob within the workspace (with optional exact `count`). */
    glob?: string;
    count?: number;
    /** Assert the agent's JSON stdout: value at `path` equals / contains. */
    trace?: {
        path: string;
        equals?: unknown;
        contains?: string;
    };
}
/** A declarative behavioral test for one skill. */
export interface TestSpec {
    name: string;
    /** Path to the skill directory (containing SKILL.md), relative to specDir. */
    skill: string;
    prompt: string;
    /** Target agents (resolved; defaults to ALL_AGENTS). */
    agents: AgentId[];
    /** Optional directory copied into the workspace before the run. */
    fixture?: string;
    /** Optional inline files (relative path -> contents) written into the workspace before the run. */
    files?: Record<string, string>;
    assert: Assertion[];
    specPath: string;
    specDir: string;
}
export interface AssertionResult {
    assertion: Assertion;
    pass: boolean;
    detail: string;
}
export interface RunResult {
    agent: AgentId;
    ran: boolean;
    exitCode: number;
    exitOk: boolean;
    durationMs: number;
    workspace: string;
    stdout: string;
    stderr: string;
    error?: string;
}
export interface CellResult {
    testName: string;
    agent: AgentId;
    run: RunResult;
    assertions: AssertionResult[];
    pass: boolean;
}
export interface MatrixReport {
    cells: CellResult[];
    tests: string[];
    agents: AgentId[];
}
