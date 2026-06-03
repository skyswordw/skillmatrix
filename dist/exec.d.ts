import type { AgentExecutor } from "./runner.js";
/** Real executor: spawns the agent CLI as a subprocess. Used by the CLI, not by unit tests. */
export declare const realExecutor: AgentExecutor;
