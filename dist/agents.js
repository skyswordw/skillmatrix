import { cpSync, mkdirSync } from "node:fs";
import { basename, join } from "node:path";
export const claudeAdapter = {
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
        if (exitCode !== 0)
            return false;
        try {
            const d = JSON.parse(stdout);
            return d.is_error === false;
        }
        catch {
            return true; // exit 0 but non-JSON: treat as success, assertions are the real gate
        }
    },
};
export const codexAdapter = {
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
export const ADAPTERS = {
    "claude-code": claudeAdapter,
    codex: codexAdapter,
};
