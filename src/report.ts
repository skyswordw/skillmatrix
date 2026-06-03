import type { AgentId, CellResult, MatrixReport } from "./types.js";

export function buildMatrix(cells: CellResult[]): MatrixReport {
  const tests: string[] = [];
  const agents: AgentId[] = [];
  for (const c of cells) {
    if (!tests.includes(c.testName)) tests.push(c.testName);
    if (!agents.includes(c.agent)) agents.push(c.agent);
  }
  return { cells, tests, agents };
}

export interface Summary {
  cells: number;
  pass: number;
  fail: number;
}

export function summarize(cells: CellResult[]): Summary {
  let pass = 0;
  for (const c of cells) if (c.pass) pass++;
  return { cells: cells.length, pass, fail: cells.length - pass };
}

const find = (cells: CellResult[], t: string, a: AgentId): CellResult | undefined =>
  cells.find((c) => c.testName === t && c.agent === a);

export interface RenderOptions {
  color?: boolean;
  /** Matrix only (test name + per-agent marks), no failure detail. */
  quiet?: boolean;
}

function paint(s: string, code: string, on: boolean): string {
  return on ? `\x1b[${code}m${s}\x1b[0m` : s;
}
const mark = (pass: boolean, on: boolean): string => paint(pass ? "✓" : "✗", pass ? "32" : "31", on);

/** Human-readable behavior matrix. */
export function renderHuman(cells: CellResult[], opts: RenderOptions = {}): string {
  const color = opts.color ?? false;
  const quiet = opts.quiet ?? false;
  const m = buildMatrix(cells);
  const out: string[] = [];
  for (const t of m.tests) {
    const per = m.agents
      .map((a) => {
        const c = find(cells, t, a);
        return `${a} ${c ? mark(c.pass, color) : "·"}`;
      })
      .join("  ·  ");
    out.push(paint(t, "1", color));
    out.push(`  ${per}`);
    if (!quiet) {
      for (const a of m.agents) {
        const c = find(cells, t, a);
        if (!c || c.pass) continue;
        out.push(`  ${paint("✗", "31", color)} ${a}:`);
        if (c.run.error) out.push(`     run error: ${c.run.error}`);
        else if (!c.run.exitOk) out.push(`     agent run did not succeed (exit ${c.run.exitCode})`);
        for (const r of c.assertions) if (!r.pass) out.push(`     - ${r.detail}`);
      }
      out.push("");
    }
  }
  const s = summarize(cells);
  out.push(
    `${s.cells} cell(s): ${paint(String(s.pass), "32", color)} ✓ pass · ${paint(String(s.fail), s.fail ? "31" : "32", color)} ✗ fail`
  );
  return out.join("\n");
}

/** Machine-readable report (slimmed: raw stdout/stderr are trimmed to tails). */
export function renderJson(cells: CellResult[]): string {
  const slim = cells.map((c) => ({
    test: c.testName,
    agent: c.agent,
    pass: c.pass,
    run: {
      ran: c.run.ran,
      exitCode: c.run.exitCode,
      exitOk: c.run.exitOk,
      durationMs: c.run.durationMs,
      ...(c.run.error ? { error: c.run.error } : {}),
      stdoutTail: c.run.stdout.slice(-500),
    },
    assertions: c.assertions.map((r) => ({ file: r.assertion.file, pass: r.pass, detail: r.detail })),
  }));
  const m = buildMatrix(cells);
  return JSON.stringify({ summary: summarize(cells), tests: m.tests, agents: m.agents, cells: slim }, null, 2);
}
