# Recruiting with client-owned code execution

The model calls `execute_python`; our harness runs it in a persistent Docker
sandbox against a candidate CSV. Variables and files survive between calls.
The sandbox has Python's standard library, no network, and no credentials.
Outreach is returned as draft text; nobody is contacted.

From the repository root, with Docker running and `OPENAI_API_KEY` in `.env`:

```sh
uv sync --locked
docker pull python:3.13-slim-bookworm
uv run python -m recruiting_code_mode.main "Prepare recruiting outreach briefs for backend engineers with Python and PostgreSQL experience."
```

[main.py](main.py) is the agent; [tools.py](tools.py) owns Docker and the tool
schema; [kernel.py](kernel.py) runs Python inside the container. Each agent run
gets a fresh sandbox, removed when the run ends. Cells have a twenty-second
limit and return `stdout`, `stderr`, `success`, and `truncated`.

## Shimmer boundary

[test_main.py](test_main.py) replaces `execute_python` with `SHIMMER_REPLACE`.
During replay no container is provisioned and no generated Python executes.
The real model receives execution results supplied by Shimmer matching or
generation. Those results must agree with the submitted code, CSV contents,
and prior calls, including errors and state left by partially executed cells.
A passing replay evaluates model behavior against simulated execution;
it does not independently establish that the Python runs correctly.

The [suite](https://app.getshimmer.dev/test-suites/b1a40a06-7ffb-4e4c-81ee-5203d184e7e2)
lives in the Shimmer org. [shimmer_test/cases.json](shimmer_test/cases.json) contains
the prompts and assertions; adjacent trace and replay files preserve the runs.
The [first replay](https://app.getshimmer.dev/test-suite-runs/be062e56-e995-4739-a4f8-ee4ed223084c)
failed: eight assertions passed and one was inconclusive. An independent execution
audit found incompatible matched results, including a stale error for corrected
code. See [verification.json](shimmer_test/verification.json).

To record a new baseline:

```sh
uv run python -m recruiting_code_mode.record "Prepare recruiting outreach briefs for backend engineers with Python and PostgreSQL experience."
uv run shimmer traces create recruiting_code_mode/.shimmer/<RUN_ID>.langsmith.json --source langsmith
```

Add the imported trace and assertions to a suite in your org, then replay:

```sh
uv run shimmer suites run recruiting-code-mode --path recruiting_code_mode.test_main --workers 1
```

For the repair case, record a genuine failed execution and its correction.
Only return an error when the current code and environment justify it; corrected
code must not inherit a failure from different baseline code. Check whether
replay actually exercised recovery. For the state case, retain both user turns
in one trace. Neither case should require the original program text.

A local smoke run queried `project_facts` with `row.get(...)`, received empty
values, and then read the actual `facts` column before drafting. A contextual
mock should preserve that empty result; it should not fill in the intended facts
for code that never read them. Generated output still needs inspection.
