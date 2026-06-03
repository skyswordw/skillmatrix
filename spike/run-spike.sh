#!/usr/bin/env bash
# skillmatrix feasibility spike — run by the user (your machine, your quota).
# Proves: a skill can be run headlessly on claude -p and codex exec with a
# deterministic, assertable filesystem effect. The marker content lives ONLY in
# SKILL.md, so a passing MARKER proves the agent discovered + executed the skill.
# Safe flags only: no permission bypass, writes confined to the workspace.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
PROMPT="Use your make-marker skill now to create its marker file in the current working directory. Then stop."

# Portable timeout: use `timeout`/`gtimeout` if present, otherwise run without one.
if command -v timeout >/dev/null 2>&1; then TO="timeout 240";
elif command -v gtimeout >/dev/null 2>&1; then TO="gtimeout 240";
else TO=""; fi

# Two isolated, PROJECT-LOCAL workspaces (skills are NOT installed globally).
rm -rf "$ROOT/ws-claude" "$ROOT/ws-codex"
mkdir -p "$ROOT/ws-claude/.claude/skills" "$ROOT/ws-codex/.agents/skills"
cp -r "$ROOT/skill/make-marker" "$ROOT/ws-claude/.claude/skills/"
cp -r "$ROOT/skill/make-marker" "$ROOT/ws-codex/.agents/skills/"
git -C "$ROOT/ws-codex" init -q 2>/dev/null || true

echo "===== CLAUDE (claude -p, acceptEdits) ====="
( cd "$ROOT/ws-claude" && $TO claude -p "$PROMPT" \
    --output-format json --permission-mode acceptEdits --max-turns 8 ) \
    >"$ROOT/claude.out" 2>"$ROOT/claude.err"
echo "exit=$?  MARKER=[$(cat "$ROOT/ws-claude/MARKER.txt" 2>/dev/null)]"
[ -s "$ROOT/claude.err" ] && { echo "stderr:"; tail -c 300 "$ROOT/claude.err"; }

echo "===== CODEX (codex exec, workspace-write) ====="
$TO codex exec "$PROMPT" -C "$ROOT/ws-codex" \
    --sandbox workspace-write --skip-git-repo-check --json -o "$ROOT/codex-last.txt" \
    >"$ROOT/codex.out" 2>"$ROOT/codex.err"
echo "exit=$?  MARKER=[$(cat "$ROOT/ws-codex/MARKER.txt" 2>/dev/null)]"
[ -s "$ROOT/codex.err" ] && { echo "stderr:"; tail -c 300 "$ROOT/codex.err"; }

echo "===== RESULT ====="
ok="skillmatrix-marker-ok"
[ "$(cat "$ROOT/ws-claude/MARKER.txt" 2>/dev/null)" = "$ok" ] && echo "claude: PASS" || echo "claude: FAIL"
[ "$(cat "$ROOT/ws-codex/MARKER.txt"  2>/dev/null)" = "$ok" ] && echo "codex:  PASS" || echo "codex:  FAIL"
echo "(structured output captured in claude.out / codex.out for later assertion design)"
