#!/usr/bin/env node
import { parseArgs } from "node:util";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ALL_AGENTS } from "./types.js";
import type { AgentId } from "./types.js";
import { discoverSpecs, loadSpec } from "./spec.js";
import { runMatrix } from "./runner.js";
import type { AgentExecutor, RunOptions } from "./runner.js";
import { realExecutor } from "./exec.js";
import { renderHuman, renderJson, summarize } from "./report.js";

const VERSION = "0.1.0";

const AGENT_ALIASES: Record<string, AgentId> = {
  claude: "claude-code",
  "claude-code": "claude-code",
  cc: "claude-code",
  codex: "codex",
};

const HELP = `skillmatrix ${VERSION} — behavioral cross-agent testing for agent skills

Runs a skill headlessly on each agent and asserts deterministic outcomes,
producing a pass/fail behavior matrix. Tests are *.smtest.json files.

Usage:
  skillmatrix [path] [options]

Arguments:
  path                 A .smtest.json file or a directory to scan. Default: "."

Options:
  -a, --agent <list>   Agents to run: claude-code,codex,all (default: all)
  -q, --quiet          Matrix only, no failure detail
      --json           Machine-readable JSON output
      --keep           Keep run workspaces for debugging
      --work-dir <d>   Base directory for run workspaces (default: OS temp)
      --timeout <sec>  Per-run timeout in seconds (default: 240)
      --no-color       Disable ANSI color
  -h, --help           Show this help
  -v, --version        Show version

Note: runs real agent CLIs (claude, codex) and consumes their quota.

Spec format (example.smtest.json):
  {
    "name": "make-marker creates the marker",
    "skill": "./skills/make-marker",
    "prompt": "Use your make-marker skill to create its marker file.",
    "agents": ["claude-code", "codex"],
    "assert": [{ "file": "MARKER.txt", "equals": "skillmatrix-marker-ok" }]
  }
`;

export interface CliResult {
  output: string;
  exitCode: number;
}

export function resolveAgents(raw: string | undefined): AgentId[] {
  if (!raw || raw.trim() === "" || raw.trim().toLowerCase() === "all") return [...ALL_AGENTS];
  const res: AgentId[] = [];
  for (const p of raw.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)) {
    if (p === "all") return [...ALL_AGENTS];
    const a = AGENT_ALIASES[p];
    if (!a) throw new Error(`unknown agent "${p}" (valid: claude-code, codex, all)`);
    if (!res.includes(a)) res.push(a);
  }
  return res.length ? res : [...ALL_AGENTS];
}

export function runCli(argv: string[], deps: { executor?: AgentExecutor; color?: boolean } = {}): CliResult {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        agent: { type: "string", short: "a" },
        quiet: { type: "boolean", short: "q", default: false },
        json: { type: "boolean", default: false },
        keep: { type: "boolean", default: false },
        "work-dir": { type: "string" },
        timeout: { type: "string" },
        "no-color": { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
        version: { type: "boolean", short: "v", default: false },
      },
    });
  } catch (err) {
    return { output: `error: ${(err as Error).message}\n\n${HELP}`, exitCode: 2 };
  }

  const { values, positionals } = parsed;
  if (values.help) return { output: HELP, exitCode: 0 };
  if (values.version) return { output: `${VERSION}\n`, exitCode: 0 };

  let agents: AgentId[];
  try {
    agents = resolveAgents(values.agent);
  } catch (e) {
    return { output: `error: ${(e as Error).message}`, exitCode: 2 };
  }

  const roots = positionals.length ? positionals : ["."];
  const specPaths: string[] = [];
  for (const r of roots) for (const p of discoverSpecs(r)) if (!specPaths.includes(p)) specPaths.push(p);
  if (!specPaths.length) return { output: `error: no *.smtest.json specs found under: ${roots.join(", ")}`, exitCode: 2 };

  let tests;
  try {
    tests = specPaths.map(loadSpec);
  } catch (e) {
    return { output: `error: ${(e as Error).message}`, exitCode: 2 };
  }

  const opts: RunOptions = { agents, keep: values.keep };
  if (values["work-dir"]) opts.workDir = values["work-dir"];
  if (values.timeout) opts.timeoutMs = Math.max(1, Number(values.timeout)) * 1000;

  const cells = runMatrix(tests, deps.executor ?? realExecutor, opts);
  const color = (deps.color ?? false) && !values["no-color"];
  const output = values.json ? renderJson(cells) : renderHuman(cells, { color, quiet: values.quiet });
  return { output, exitCode: summarize(cells).fail > 0 ? 1 : 0 };
}

function isMain(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return realpathSync(entry) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}

if (isMain()) {
  const color = process.stdout.isTTY === true && !process.env.NO_COLOR;
  const res = runCli(process.argv.slice(2), { color });
  process.stdout.write(res.output.endsWith("\n") ? res.output : res.output + "\n");
  process.exit(res.exitCode);
}
