# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-06-03

Initial release: behavioral cross-agent testing for agent skills.

### Added
- Declarative test specs (`*.smtest.json`): skill + prompt + target agents + assertions.
- Filesystem assertions: `exists`, `equals`, `contains`, `matches` — deterministic and cross-agent.
- Agent adapters for Claude Code (`claude -p`) and Codex (`codex exec`), each installing
  the skill into the correct discovery path (`.claude/skills` / `.agents/skills`).
- Injectable `AgentExecutor`: the real one shells out (`spawnSync`); a fake one lets the
  whole orchestration be unit-tested without spawning real agents.
- Isolated per-`(test × agent)` workspaces; pass/fail behavior matrix.
- Output: human matrix with ANSI color and `--quiet`, plus `--json`; CI exit codes.
- 22 tests on `node:test`; zero runtime dependencies.
- Feasibility proven by `spike/` and a live end-to-end run on both agents.

[Unreleased]: https://github.com/skyswordw/skillmatrix/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/skyswordw/skillmatrix/releases/tag/v0.1.0
