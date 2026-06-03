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

/** Human-readable behavior matrix. */
export function renderHuman(cells: CellResult[]): string {
  const m = buildMatrix(cells);
  const out: string[] = [];
  for (const t of m.tests) {
    const per = m.agents
      .map((a) => {
        const c = find(cells, t, a);
        return `${a} ${c ? (c.pass ? "✓" : "✗") : "·"}`;
      })
      .join("  ·  ");
    out.push(t);
    out.push(`  ${per}`);
    for (const a of m.agents) {
      const c = find(cells, t, a);
      if (!c || c.pass) continue;
      out.push(`  ✗ ${a}:`);
      if (c.run.error) out.push(`     run error: ${c.run.error}`);
      else if (!c.run.exitOk) out.push(`     agent run did not succeed (exit ${c.run.exitCode})`);
      for (const r of c.assertions) if (!r.pass) out.push(`     - ${r.detail}`);
    }
    out.push("");
  }
  const s = summarize(cells);
  out.push(`${s.cells} cell(s): ${s.pass} ✓ pass · ${s.fail} ✗ fail`);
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
