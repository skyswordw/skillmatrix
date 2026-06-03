import type { AgentId } from "./types.js";
export interface AgentCommand {
    cmd: string;
    args: string[];
    cwd: string;
}
export interface AgentAdapter {
    id: AgentId;
    /** Install a skill directory into this agent's discovery path inside the workspace. */
    installSkill(workspace: string, skillDir: string): void;
    /** The headless command to run the skill in the workspace. */
    command(prompt: string, workspace: string): AgentCommand;
    /** Decide whether the run itself succeeded (separate from assertions). */
    succeeded(exitCode: number, stdout: string): boolean;
}
export declare const claudeAdapter: AgentAdapter;
export declare const codexAdapter: AgentAdapter;
export declare const ADAPTERS: Record<AgentId, AgentAdapter>;
