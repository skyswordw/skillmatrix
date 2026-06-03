# Contributing to skillmatrix

Thanks for helping make agent skills verifiable across agents! New assertion
kinds, agent adapters, and real-world test specs are all welcome.

## Development setup

```bash
npm install      # project-local; never use -g
npm run check    # typecheck (no emit)
npm test         # build tests + run the node:test suite (NO real agents)
npm run build    # emit dist/
```

Node >= 20. There are no runtime dependencies — keep it that way.

## Architecture in one minute

- **`spec.ts`** loads/validates `*.smtest.json` specs.
- **`agents.ts`** holds the per-agent adapters: where to install a skill, the
  headless command to run, and how to judge run success.
- **`runner.ts`** orchestrates a `(test × agent)` cell against an isolated
  workspace. It takes an **`AgentExecutor`** — the real one (`exec.ts`) shells
  out to the CLIs; tests inject a fake that simulates agent filesystem effects.
- **`assert.ts`** evaluates deterministic filesystem assertions.
- **`report.ts`** renders the behavior matrix (human / JSON).

This injection boundary is the key idea: **never spawn real agents in the test
suite.** Unit-test orchestration with a fake executor instead.

## Adding an assertion kind

1. Extend `Assertion` in `types.ts` and the validation in `spec.ts`.
2. Handle it in `evaluateAssertion` (`assert.ts`) with a clear `detail` message.
3. Add positive + negative cases in `assert.test.ts`.

## Adding an agent

1. Add the id to `AgentId` (`types.ts`).
2. Implement an `AgentAdapter` in `agents.ts` (skill install path, headless
   command, success check) and register it in `ADAPTERS`.
3. Validate the real invocation with a spike (see `spike/`) before relying on it;
   keep the unit tests executor-injected.

## Pull requests

- Keep the diff focused; update `CHANGELOG.md` under `[Unreleased]`.
- `npm run check` and `npm test` must be green (CI runs both).
- Live runs cost agent quota — never put real-agent runs in CI or unit tests.
