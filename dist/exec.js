import { spawnSync } from "node:child_process";
/** Real executor: spawns the agent CLI as a subprocess. Used by the CLI, not by unit tests. */
export const realExecutor = {
    run(cmd, args, cwd, timeoutMs) {
        const start = Date.now();
        const r = spawnSync(cmd, args, {
            cwd,
            timeout: timeoutMs,
            encoding: "utf8",
            maxBuffer: 64 * 1024 * 1024,
        });
        const durationMs = Date.now() - start;
        const outcome = {
            exitCode: r.status ?? (r.signal ? 124 : -1),
            stdout: r.stdout ?? "",
            stderr: r.stderr ?? "",
            durationMs,
        };
        if (r.error) {
            outcome.error =
                r.error.code === "ENOENT"
                    ? `command not found: ${cmd} (is the ${cmd} CLI installed and on PATH?)`
                    : r.error.message;
        }
        return outcome;
    },
};
