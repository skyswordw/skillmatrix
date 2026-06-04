import { cpSync, mkdirSync, mkdtempSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { evaluateAssertion } from "./assert.js";
import { ADAPTERS } from "./agents.js";
import type { AgentId, CellResult, RunResult, TestSpec } from "./types.js";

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
export function runCell(test: TestSpec, agent: AgentId, executor: AgentExecutor, opts: RunOptions = {}): CellResult {
  const adapter = ADAPTERS[agent];
  const base = opts.workDir ?? tmpdir();
  mkdirSync(base, { recursive: true });
  const workspace = mkdtempSync(join(base, `smx-${agent}-`));
  const run: RunResult = {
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
      if (existsSync(fx)) cpSync(fx, workspace, { recursive: true });
    }
    if (test.files) {
      for (const [rel, content] of Object.entries(test.files)) {
        const dest = join(workspace, rel);
        mkdirSync(dirname(dest), { recursive: true });
        writeFileSync(dest, content);
      }
    }
    const skillDir = resolve(test.specDir, test.skill);
    if (!existsSync(skillDir)) throw new Error(`skill directory not found: ${skillDir}`);
    adapter.installSkill(workspace, skillDir);

    const c = adapter.command(test.prompt, workspace);
    const out = executor.run(c.cmd, c.args, c.cwd, opts.timeoutMs ?? 240_000);
    run.ran = true;
    run.exitCode = out.exitCode;
    run.stdout = out.stdout;
    run.stderr = out.stderr;
    run.durationMs = out.durationMs;
    if (out.error) run.error = out.error;
    run.exitOk = out.error ? false : adapter.succeeded(out.exitCode, out.stdout);
  } catch (e) {
    run.error = (e as Error).message;
  }

  // Assertions run BEFORE cleanup, against the live workspace (+ captured stdout for `trace`).
  const assertions = test.assert.map((a) => evaluateAssertion(workspace, a, { stdout: run.stdout }));
  const pass = run.ran && run.exitOk && assertions.every((r) => r.pass);

  if (!opts.keep) {
    try {
      rmSync(workspace, { recursive: true, force: true });
    } catch {
      /* best effort */
    }
  }
  return { testName: test.name, agent, run, assertions, pass };
}

/** Run every (test x agent) combination. */
export function runMatrix(tests: TestSpec[], executor: AgentExecutor, opts: RunOptions = {}): CellResult[] {
  const cells: CellResult[] = [];
  for (const t of tests) {
    const agents = opts.agents && opts.agents.length ? opts.agents.filter((a) => t.agents.includes(a)) : t.agents;
    for (const a of agents) cells.push(runCell(t, a, executor, opts));
  }
  return cells;
}
