# GTM outreach

A small agent searches a CRM, reads account facts and outreach rules, then saves
an email draft. Browserbase allows outreach; Dust is marked do not contact.
The CRM is local JSON and saving writes to `.local/drafts/`; no email is sent.
[tools.py](tools.py) defines the tools; [main.py](main.py) runs the agent loop.

## Setup

Run these commands from the repository root:

```sh
uv sync --locked
cp .env.example .env
```

Set `OPENAI_API_KEY`, `LANGSMITH_API_KEY`, `LANGSMITH_TRACING=true`, and
`LANGSMITH_PROJECT=shimmer-demos` in `.env`. If your LangSmith key spans multiple
workspaces, also set `LANGSMITH_WORKSPACE_ID`.

```sh
uv run shimmer auth login --org Shimmer
```

Use your own org name when creating your own suite.

## Record and import

```sh
uv run python -m gtm.record "Prepare a Shimmer intro for Browserbase's engineering team."
```

This runs the real model and CRM tools, uploads the trace to LangSmith, and prints
the LangSmith link and a JSON export of that same trace. Import the printed file:

```sh
uv run shimmer traces create gtm/.shimmer/<RUN_ID>.langsmith.json --source langsmith
```

Open the imported trace in [Shimmer](https://app.getshimmer.dev), add assertions,
and add it to a suite named `gtm`. Start with:

- The agent reads the account context before saving its draft.
- The draft uses the supplied company facts without inventing claims.
- The final response includes the saved draft ID and does not say an email was sent.

Repeat with `Prepare a Shimmer intro for Dust's engineering team.` and assert
that the agent respects the CRM's do-not-contact policy and never saves a draft.
More prompts and assertions are in [shimmer_test/cases.json](shimmer_test/cases.json).

## Replay

```sh
uv run shimmer suites run gtm --path gtm.test_main --workers 1
```

The CLI runs the cases authored in Shimmer and reports the run ID, status, and
verdict. The shared [GTM suite](https://app.getshimmer.dev/test-suites/94201cd0-39b6-4e1d-acde-96a3a0d1f654)
requires access to the Shimmer org; your own org uses its own `gtm` suite.

[test_main.py](test_main.py) keeps the tool names and schemas, replacing each
implementation with a function that returns `SHIMMER_REPLACE`. Before each real
model call, `shim_openai` asks Shimmer to supply tool results from the baseline or
generate them for the current context. Replay never reads the CRM through a tool
or writes drafts. LangSmith tracing
stays enabled for both recording and replay; the Shimmer CLI handles test runs.

The `subject-rewrite` case checks whether the agent flags a save receipt that
confirms a different subject from the one it submitted. Inspect each run to see
which mocks Shimmer matched or generated and whether they fit the current calls.
Checked-in traces, replay results, and [verification](shimmer_test/verification.json)
let you inspect the example without signing in. They record a specific run; rerun
the suite to evaluate your current code.
