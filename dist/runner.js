import { cpSync, mkdirSync, mkdtempSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { evaluateAssertion } from "./assert.js";
import { ADAPTERS } from "./agents.js";
/** Run one (test x agent) cell: build an isolated workspace, install the skill, run the agent, assert. */
export function runCell(test, agent, executor, opts = {}) {
    const adapter = ADAPTERS[agent];
    const base = opts.workDir ?? tmpdir();
    mkdirSync(base, { recursive: true });
    const workspace = mkdtempSync(join(base, `smx-${agent}-`));
    const run = {
        agent,
        ran: false,
        exitCode: -1,
        exitOk: false,
        durationMs: 0,
        workspace,
        stdout: "",
        stderr: "",
    };
    try {
        if (test.fixture) {
            const fx = resolve(test.specDir, test.fixture);
            if (existsSync(fx))
                cpSync(fx, workspace, { recursive: true });
        }
        if (test.files) {
            for (const [rel, content] of Object.entries(test.files)) {
                const dest = join(workspace, rel);
                mkdirSync(dirname(dest), { recursive: true });
                writeFileSync(dest, content);
            }
        }
        const skillDir = resolve(test.specDir, test.skill);
        if (!existsSync(skillDir))
            throw new Error(`skill directory not found: ${skillDir}`);
        adapter.installSkill(workspace, skillDir);
        const c = adapter.command(test.prompt, workspace);
        const out = executor.run(c.cmd, c.args, c.cwd, opts.timeoutMs ?? 240_000);
        run.ran = true;
        run.exitCode = out.exitCode;
        run.stdout = out.stdout;
        run.stderr = out.stderr;
        run.durationMs = out.durationMs;
        if (out.error)
            run.error = out.error;
        run.exitOk = out.error ? false : adapter.succeeded(out.exitCode, out.stdout);
    }
    catch (e) {
        run.error = e.message;
    }
    // Assertions run BEFORE cleanup, against the live workspace (+ captured stdout for `trace`).
    const assertions = test.assert.map((a) => evaluateAssertion(workspace, a, { stdout: run.stdout }));
    const pass = run.ran && run.exitOk && assertions.every((r) => r.pass);
    if (!opts.keep) {
        try {
            rmSync(workspace, { recursive: true, force: true });
        }
        catch {
            /* best effort */
        }
    }
    return { testName: test.name, agent, run, assertions, pass };
}
/** Run every (test x agent) combination. */
export function runMatrix(tests, executor, opts = {}) {
    const cells = [];
    for (const t of tests) {
        const agents = opts.agents && opts.agents.length ? opts.agents.filter((a) => t.agents.includes(a)) : t.agents;
        for (const a of agents)
            cells.push(runCell(t, a, executor, opts));
    }
    return cells;
}
