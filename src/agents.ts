import { cpSync, mkdirSync } from "node:fs";
import { basename, join } from "node:path";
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

export const claudeAdapter: AgentAdapter = {
  id: "claude-code",
  installSkill(workspace, skillDir) {
    const dir = join(workspace, ".claude", "skills");
    mkdirSync(dir, { recursive: true });
    cpSync(skillDir, join(dir, basename(skillDir)), { recursive: true });
  },
  command(prompt, workspace) {
    return {
      cmd: "claude",
      args: ["-p", prompt, "--output-format", "json", "--permission-mode", "acceptEdits", "--max-turns", "12"],
      cwd: workspace,
    };
  },
  succeeded(exitCode, stdout) {
    if (exitCode !== 0) return false;
    try {
      const d = JSON.parse(stdout) as { is_error?: boolean };
      return d.is_error === false;
    } catch {
      return true; // exit 0 but non-JSON: treat as success, assertions are the real gate
    }
  },
};

export const codexAdapter: AgentAdapter = {
  id: "codex",
  installSkill(workspace, skillDir) {
    const dir = join(workspace, ".agents", "skills");
    mkdirSync(dir, { recursive: true });
    cpSync(skillDir, join(dir, basename(skillDir)), { recursive: true });
  },
  command(prompt, workspace) {
    return {
      cmd: "codex",
      args: ["exec", prompt, "-C", workspace, "--sandbox", "workspace-write", "--skip-git-repo-check", "--json"],
      cwd: workspace,
    };
  },
  succeeded(exitCode) {
    return exitCode === 0;
  },
};

export const ADAPTERS: Record<AgentId, AgentAdapter> = {
  "claude-code": claudeAdapter,
  codex: codexAdapter,
};
