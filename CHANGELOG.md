# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0] - 2026-06-04

Hardening pass (from a multi-lens audit).

### Security
- Assertion file paths are now confined to the run workspace — absolute paths
  and `..` escapes are rejected at parse time and at evaluation (previously a
  spec could read arbitrary host files like `../../../etc/passwd`).

### Fixed
- File content is CRLF-normalized (`\r\n` → `\n`) before equals/contains/matches,
  so identical output no longer fails on Windows agents.

### Added
- `trace` assertion: check the agent's JSON stdout (claude `--output-format json`
  or codex `--json` JSONL) at a dot-path (`equals` / `contains`) — verify what the
  skill actually did, not just its filesystem effects.
- `directory` assertion (assert a path is a directory) and `glob` + optional
  `count` assertion (assert N files match a pattern).

## [0.1.1] - 2026-06-04

### Added
- `json` assertion: assert that a produced file parses as JSON and the value at a
  dot-path (e.g. `items.0.id`) deep-equals an expected value.
- Inline `files` spec field: seed input files into the workspace before the run
  (`{ "data/input.txt": "..." }`), alongside or instead of a `fixture` directory.
- 4 more tests (26 total).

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

[Unreleased]: https://github.com/skyswordw/skillmatrix/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/skyswordw/skillmatrix/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/skyswordw/skillmatrix/releases/tag/v0.1.0
