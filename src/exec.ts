import { spawnSync } from "node:child_process";
import type { AgentExecutor, ExecOutcome } from "./runner.js";

/** Real executor: spawns the agent CLI as a subprocess. Used by the CLI, not by unit tests. */
export const realExecutor: AgentExecutor = {
  run(cmd, args, cwd, timeoutMs): ExecOutcome {
    const start = Date.now();
    const r = spawnSync(cmd, args, {
      cwd,
      timeout: timeoutMs,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
    const durationMs = Date.now() - start;
    const outcome: ExecOutcome = {
      exitCode: r.status ?? (r.signal ? 124 : -1),
      stdout: r.stdout ?? "",
      stderr: r.stderr ?? "",
      durationMs,
    };
    if (r.error) {
      outcome.error =
        (r.error as NodeJS.ErrnoException).code === "ENOENT"
          ? `command not found: ${cmd} (is the ${cmd} CLI installed and on PATH?)`
          : r.error.message;
    }
    return outcome;
  },
};
